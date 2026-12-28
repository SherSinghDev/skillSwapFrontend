const express = require('express');
const router = express.Router();
const PointTransaction = require('../../models/PointTransaction');
const PayoutRequest = require('../../models/PayoutRequest');
const User = require('../../models/User');
const { emitToUser, broadcastEvent } = require('../../socket');
const { requireAuth, requireAdminAuth } = require('../../middleware/auth');

const POINTS_TO_CURRENCY_RATE = 0.02;

const PAYOUT_RATES = {
  store_credit: 1.0,
  upi: 0.80,
  bank_transfer: 0.80,
  paypal: 0.75,
};

const MAX_BANK_ACCOUNTS = 3;

function getCashfreeVrsConfig() {
  const clientId = (process.env.CASHFREE_VERIFICATION_CLIENT_ID || process.env.CASHFREE_APP_ID || '').trim();
  const clientSecret = (process.env.CASHFREE_VERIFICATION_CLIENT_SECRET || process.env.CASHFREE_SECRET_KEY || '').trim();
  const envName = String(process.env.CASHFREE_VERIFICATION_ENV || process.env.CASHFREE_ENV || 'production').trim().toLowerCase();
  const baseUrl = envName === 'sandbox'
    ? 'https://sandbox.cashfree.com/verification'
    : 'https://api.cashfree.com/verification';
  return { clientId, clientSecret, baseUrl, apiVersion: '2024-12-01' };
}

// GET /earnings/bank-accounts
router.get('/bank-accounts', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('verifiedBankAccounts').lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.json({
      success: true,
      bankAccounts: Array.isArray(user.verifiedBankAccounts) ? user.verifiedBankAccounts : [],
      maxAccounts: MAX_BANK_ACCOUNTS,
    });
  } catch (err) {
    console.error('[Get Verified Bank Accounts Error]', err);
    return res.status(500).json({ success: false, message: 'Failed to load bank accounts' });
  }
});

// POST /earnings/bank-accounts/verify
router.post('/bank-accounts/verify', requireAuth, async (req, res) => {
  try {
    const cleanAccount = String(req.body?.accountNumber || req.body?.bank_account || '').replace(/\s+/g, '').trim();
    const cleanIfsc = String(req.body?.ifscCode || req.body?.ifsc || '').replace(/\s+/g, '').toUpperCase().trim();
    const cleanName = String(req.body?.accountName || req.body?.accountHolderName || req.body?.name || '').trim();

    if (cleanAccount.length < 6 || cleanAccount.length > 40) {
      return res.status(400).json({ success: false, message: 'Please enter a valid bank account number.' });
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 11-character IFSC code (e.g. HDFC0001234).' });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const existingList = Array.isArray(user.verifiedBankAccounts) ? user.verifiedBankAccounts : [];
    const already = existingList.find(
      (b) => String(b.accountNumber) === cleanAccount && String(b.ifscCode).toUpperCase() === cleanIfsc
    );
    if (already) {
      return res.json({
        success: true,
        alreadyVerified: true,
        bankAccount: already,
        bankAccounts: existingList,
        message: 'This bank account is already verified.',
      });
    }

    if (existingList.length >= MAX_BANK_ACCOUNTS) {
      return res.status(400).json({
        success: false,
        message: `You can add a maximum of ${MAX_BANK_ACCOUNTS} verified bank accounts.`,
      });
    }

    const { clientId, clientSecret, baseUrl, apiVersion } = getCashfreeVrsConfig();
    if (!clientId || !clientSecret) {
      return res.status(500).json({ success: false, message: 'Cashfree verification credentials are not configured.' });
    }

    const cfResp = await fetch(`${baseUrl}/bank-account/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': clientId,
        'x-client-secret': clientSecret,
        'x-api-version': apiVersion,
      },
      body: JSON.stringify({
        bank_account: cleanAccount,
        ifsc: cleanIfsc,
        ...(cleanName ? { name: cleanName } : {}),
        ...(user.phone ? { phone: String(user.phone).replace(/\D/g, '').slice(-10) } : {}),
      }),
    });

    const cfData = await cfResp.json().catch(() => ({}));
    const accountStatus = String(cfData.account_status || '').toUpperCase();
    const isValidBank = cfResp.ok && (accountStatus === 'VALID' || cfData.account_status_code === 'ACCOUNT_IS_VALID');

    if (!isValidBank) {
      return res.status(cfResp.status >= 400 && cfResp.status < 500 ? cfResp.status : 400).json({
        success: false,
        message: cfData?.message || cfData?.account_status_code || 'Bank account verification failed. Please check your account number and IFSC.',
        data: cfData,
      });
    }

    const newAccount = {
      accountNumber: cleanAccount,
      ifscCode: cleanIfsc,
      accountHolderName: cleanName || cfData.name || user.name || '',
      nameAtBank: cfData.name || '',
      bankName: cfData.bank_name || '',
      branch: cfData.branch || '',
      referenceId: cfData.reference_id ? String(cfData.reference_id) : '',
      utr: cfData.utr || '',
      verifiedAt: new Date(),
    };

    user.verifiedBankAccounts = [...existingList, newAccount];
    await user.save();

    const savedAccount = user.verifiedBankAccounts[user.verifiedBankAccounts.length - 1];
    return res.json({
      success: true,
      alreadyVerified: false,
      bankAccount: savedAccount,
      bankAccounts: user.verifiedBankAccounts,
      message: 'Bank account verified successfully!',
    });
  } catch (err) {
    console.error('[Verify Bank Account Error]', err);
    return res.status(500).json({ success: false, message: err.message || 'Bank verification service error' });
  }
});

// GET /earnings/summary/:userId
router.get('/summary/:userId', requireAuth, async (req, res) => {
  try {
    const userId = req.isAdmin ? req.params.userId : req.userId;
    if (!req.isAdmin && String(req.userId) !== String(req.params.userId)) {
      return res.status(403).json({ message: 'Forbidden: You can only view your own earnings summary' });
    }

    const userTx = await PointTransaction.find({ userId });
    const userPo = await PayoutRequest.find({ userId });

    const totalEarnedPoints = userTx
      .filter(
        (t) =>
          t.type === 'earned' &&
          (t.source === 'class_taught' || t.source === 'learner_bonus' || t.source === 'monthly_subscription') &&
          t.source !== 'refund' &&
          !t.description?.toLowerCase().includes('refund')
      )
      .reduce((sum, t) => sum + t.amount, 0);

    const redeemedPoints = userPo
      .filter((p) => p.status !== 'rejected')
      .reduce((sum, p) => sum + (p.credits || p.points || 0), 0);

    const availablePoints = Math.max(0, totalEarnedPoints - redeemedPoints);

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const currentMonthTx = userTx.filter((t) => {
      const d = new Date(t.timestamp || t.createdAt);
      return (
        d.getMonth() === currentMonth &&
        d.getFullYear() === currentYear &&
        t.type === 'earned' &&
        (t.source === 'class_taught' || t.source === 'learner_bonus' || t.source === 'monthly_subscription') &&
        t.source !== 'refund' &&
        !t.description?.toLowerCase().includes('refund')
      );
    });

    const currentMonthPoints = currentMonthTx.reduce((sum, t) => sum + t.amount, 0);
    const currentMonthClasses = currentMonthTx.filter((t) => t.source === 'class_taught' && !t.description?.toLowerCase().includes('refund')).length;

    const totalPayouts = userPo.length;
    const completedPayouts = userPo.filter((p) => p.status === 'completed').length;
    const pendingPayouts = userPo.filter((p) => p.status === 'pending').length;

    res.json({
      userId,
      totalEarnedPoints,
      availablePoints,
      availableCurrency: Math.round(availablePoints * POINTS_TO_CURRENCY_RATE * 100) / 100,
      currentMonthPoints,
      currentMonthClasses,
      totalPayouts,
      completedPayouts,
      pendingPayouts,
    });
  } catch (err) {
    console.error('[Earnings Summary Error]', err);
    res.status(500).json({ message: 'Failed to fetch earnings summary' });
  }
});

// GET /earnings/transactions/:userId
router.get('/transactions/:userId', requireAuth, async (req, res) => {
  try {
    if (!req.isAdmin && String(req.userId) !== String(req.params.userId)) {
      return res.status(403).json({ message: 'Forbidden: You can only view your own transactions' });
    }
    const userId = req.params.userId;
    const transactions = await PointTransaction.find({ userId }).sort({ createdAt: -1 });
    res.json(transactions);
  } catch (err) {
    console.error('[Earnings Transactions Error]', err);
    res.status(500).json({ message: 'Failed to fetch transactions' });
  }
});

// GET /earnings/payouts/:userId
router.get('/payouts/:userId', requireAuth, async (req, res) => {
  try {
    if (!req.isAdmin && String(req.userId) !== String(req.params.userId)) {
      return res.status(403).json({ message: 'Forbidden: You can only view your own payouts' });
    }
    const userId = req.params.userId;
    const payouts = await PayoutRequest.find({ userId }).sort({ createdAt: -1 });
    res.json(payouts);
  } catch (err) {
    console.error('[Earnings Payouts Error]', err);
    res.status(500).json({ message: 'Failed to fetch payouts' });
  }
});

// POST /earnings/award
router.post('/award', async (req, res) => {
  try {
    const { userId, amount, source, description, swapId } = req.body;
    if (!userId || !amount || !source) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const transaction = new PointTransaction({
      userId,
      amount: Number(amount),
      type: 'earned',
      source,
      description: description || 'Points awarded',
      swapId: swapId || null,
    });

    await transaction.save();

    res.status(201).json(transaction);
  } catch (err) {
    console.error('[Award Points Error]', err);
    res.status(500).json({ message: 'Failed to award points' });
  }
});

// POST /earnings/payout-request
router.post('/payout-request', requireAuth, async (req, res) => {
  try {
    const userId = req.isAdmin ? (req.body.userId || req.userId) : req.userId;
    const { userName, userAvatar, points, method, payoutDetails } = req.body;
    if (!userId || !points || !method) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const numCredits = Number(req.body.credits || points || 0);
    if (method === 'bank_transfer') {
      const reqAcc = String(payoutDetails?.accountNumber || '').replace(/\s+/g, '').trim();
      const reqIfsc = String(payoutDetails?.ifscCode || '').replace(/\s+/g, '').toUpperCase().trim();
      const userDoc = await User.findById(userId).select('verifiedBankAccounts').lean();
      const verifiedList = Array.isArray(userDoc?.verifiedBankAccounts) ? userDoc.verifiedBankAccounts : [];
      const isVerifiedBank = verifiedList.some(
        (b) => String(b.accountNumber) === reqAcc && String(b.ifscCode).toUpperCase() === reqIfsc
      );
      if (!isVerifiedBank) {
        return res.status(400).json({
          message: 'Please verify your bank account via Cashfree before submitting a bank transfer payout.',
        });
      }
    }

    const rate = PAYOUT_RATES[method] || 1.0;
    const isStoreCredit = method === 'store_credit';
    const amountCurrency = Math.round(numCredits * rate * 100) / 100;
    const status = isStoreCredit ? 'completed' : 'pending';

    const payout = new PayoutRequest({
      userId,
      userName: userName || 'User',
      userAvatar: userAvatar || '',
      points: numCredits,
      credits: numCredits,
      amount: amountCurrency,
      currency: 'INR',
      method,
      payoutDetails: payoutDetails || {},
      status,
      processedAt: isStoreCredit ? new Date() : null,
      transactionRef: isStoreCredit ? `SC-${Math.floor(10000 + Math.random() * 90000)}` : null,
    });

    await payout.save();

    const redeemTx = new PointTransaction({
      userId,
      amount: numCredits,
      type: 'redeemed',
      source: 'payout',
      description: `Redeemed for ${method.replace('_', ' ').toUpperCase()} (₹${amountCurrency})`,
    });

    await redeemTx.save();

    // If store_credit payout, increment user credits balance in User model
    if (isStoreCredit) {
      await User.findByIdAndUpdate(userId, { $inc: { credits: numCredits } });
    }

    emitToUser(userId, 'payout_updated', payout);
    emitToUser(userId, 'credits_updated', { userId });
    broadcastEvent('admin_payout_updated', payout);

    res.status(201).json(payout);
  } catch (err) {
    console.error('[Request Payout Error]', err);
    res.status(500).json({ message: 'Failed to create payout request' });
  }
});

// GET /earnings/admin/payouts
router.get('/admin/payouts', requireAdminAuth, async (req, res) => {
  try {
    const payouts = await PayoutRequest.find({}).sort({ createdAt: -1 });
    res.json(payouts);
  } catch (err) {
    console.error('[Admin Payouts Fetch Error]', err);
    res.status(500).json({ message: 'Failed to fetch admin payouts' });
  }
});

// Helper function to format method name
const formatMethodName = (method) => {
  const map = {
    store_credit: 'Store Credit',
    bank_transfer: 'Bank Transfer',
    upi: 'UPI Transfer',
    paypal: 'PayPal',
  };
  return map[method] || method || 'Payout';
};

// PATCH /earnings/admin/payouts/:payoutId/approve
router.patch('/admin/payouts/:payoutId/approve', requireAdminAuth, async (req, res) => {
  try {
    const { payoutId } = req.params;
    const { reviewedBy } = req.body;

    const payout = await PayoutRequest.findByIdAndUpdate(
      payoutId,
      {
        status: 'approved',
        reviewedBy: reviewedBy || 'admin',
        processedAt: new Date(),
      },
      { new: true }
    );

    if (!payout) return res.status(404).json({ message: 'Payout not found' });
    emitToUser(payout.userId, 'payout_updated', payout);
    emitToUser(payout.userId, 'credits_updated', { userId: payout.userId });
    broadcastEvent('admin_payout_updated', payout);

    // 🔔 Send real-time notification alert to the user
    const pointsAmount = payout.credits || payout.points || 0;
    const moneyAmount = payout.amount ? `₹${payout.amount}` : `${pointsAmount} Credits`;
    const methodName = formatMethodName(payout.method);

    emitToUser(payout.userId.toString(), 'new_notification', {
      category: 'system',
      title: '✅ Payout Request Approved!',
      body: `Your payout request of ${pointsAmount} credits (${moneyAmount}) via ${methodName} has been approved and is being processed.`,
      metadata: {
        payoutId: payout._id.toString(),
        type: 'payout-action',
        action: 'payout_approved',
        points: pointsAmount,
        amount: payout.amount,
        method: payout.method,
        status: 'approved',
        link: '/earnings/history',
      },
    });

    res.json(payout);
  } catch (err) {
    console.error('[Approve Payout Error]', err);
    res.status(500).json({ message: 'Failed to approve payout' });
  }
});

// PATCH /earnings/admin/payouts/:payoutId/reject
router.patch('/admin/payouts/:payoutId/reject', requireAdminAuth, async (req, res) => {
  try {
    const { payoutId } = req.params;
    const { reviewedBy, rejectionReason } = req.body;

    const payout = await PayoutRequest.findByIdAndUpdate(
      payoutId,
      {
        status: 'rejected',
        reviewedBy: reviewedBy || 'admin',
        rejectionReason: rejectionReason || 'Rejected by admin',
        processedAt: new Date(),
      },
      { new: true }
    );

    if (!payout) return res.status(404).json({ message: 'Payout not found' });
    emitToUser(payout.userId, 'payout_updated', payout);
    emitToUser(payout.userId, 'credits_updated', { userId: payout.userId });
    broadcastEvent('admin_payout_updated', payout);

    // 🔔 Send real-time notification alert to the user
    const pointsAmount = payout.credits || payout.points || 0;
    const moneyAmount = payout.amount ? `₹${payout.amount}` : `${pointsAmount} Credits`;
    const methodName = formatMethodName(payout.method);
    const reasonText = rejectionReason || 'Rejected by admin';

    emitToUser(payout.userId.toString(), 'new_notification', {
      category: 'system',
      title: '❌ Payout Request Rejected',
      body: `Your payout request of ${pointsAmount} credits (${moneyAmount}) via ${methodName} was rejected. Reason: ${reasonText}. Your points remain in your balance.`,
      metadata: {
        payoutId: payout._id.toString(),
        type: 'payout-action',
        action: 'payout_rejected',
        points: pointsAmount,
        amount: payout.amount,
        method: payout.method,
        reason: reasonText,
        status: 'rejected',
        link: '/earnings/history',
      },
    });

    res.json(payout);
  } catch (err) {
    console.error('[Reject Payout Error]', err);
    res.status(500).json({ message: 'Failed to reject payout' });
  }
});

// PATCH /earnings/admin/payouts/:payoutId/complete
router.patch('/admin/payouts/:payoutId/complete', requireAdminAuth, async (req, res) => {
  try {
    const { payoutId } = req.params;
    const { reviewedBy, transactionRef } = req.body;

    const txnRef = transactionRef || `TXN-${Date.now()}`;
    const payout = await PayoutRequest.findByIdAndUpdate(
      payoutId,
      {
        status: 'completed',
        reviewedBy: reviewedBy || 'admin',
        transactionRef: txnRef,
        processedAt: new Date(),
      },
      { new: true }
    );

    if (!payout) return res.status(404).json({ message: 'Payout not found' });
    emitToUser(payout.userId, 'payout_updated', payout);
    emitToUser(payout.userId, 'credits_updated', { userId: payout.userId });
    broadcastEvent('admin_payout_updated', payout);

    // 🔔 Send real-time notification alert to the user
    const pointsAmount = payout.credits || payout.points || 0;
    const moneyAmount = payout.amount ? `₹${payout.amount}` : `${pointsAmount} Credits`;
    const methodName = formatMethodName(payout.method);

    emitToUser(payout.userId.toString(), 'new_notification', {
      category: 'system',
      title: '🎉 Payout Completed!',
      body: `Your payout of ${pointsAmount} credits (${moneyAmount}) via ${methodName} has been completed! Reference: ${txnRef}`,
      metadata: {
        payoutId: payout._id.toString(),
        type: 'payout-action',
        action: 'payout_completed',
        points: pointsAmount,
        amount: payout.amount,
        method: payout.method,
        transactionRef: txnRef,
        status: 'completed',
        link: '/earnings/history',
      },
    });

    res.json(payout);
  } catch (err) {
    console.error('[Complete Payout Error]', err);
    res.status(500).json({ message: 'Failed to complete payout' });
  }
});

module.exports = router;
