export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export const HOMEPAGE_FAQS: FAQItem[] = [
  {
    id: 'faq-1',
    question: 'What is skill exchange and how does it work?',
    answer:
      "Skill exchange on Leteski lets you learn a new skill in exchange for sharing a skill you already know, all without spending any money.\n\nLet's take an example: I am really good at music, and I want to learn running. On the other hand, there's another person who wants to learn music and is really good at running—in fact, they're almost a champion at it.\n\nSo, both of us can exchange our skills through Skill Exchange, where we teach what we know and learn something new in return, without spending any money.",
  },
  {
    id: 'faq-3',
    question: 'Can I trade services without spending money?',
    answer:
      "The concept is simple: On Leteski, you don't have to pay money to learn something new. You can also exchange your skills for knowledge!\n\nWant to learn from a teacher without spending money? No problem! Teach them something you know in return, and both of you benefit.\n\nBut if you don't want to teach in exchange, you can simply pay the teacher and learn.\n\nLeteski gives you both options: Learn by paying money or learn by exchanging skills. Because sometimes, your skills are worth just as much as money!",
  },
  {
    id: 'faq-4',
    question: 'How do I find freelance work in India without experience?',
    answer:
      "You don't need years of experience to start earning. All you need is knowledge of something you can teach!\n\nYes, you can earn money from the comfort of your home by sharing what you know with others.\n\nAnd since you've made it this far, why not visit Leteski.com and explore it yourself? You might find the answer you've been looking for right there!\n\nYou have knowledge. Someone wants to learn. Leteski brings you together!",
  },
  {
    id: 'faq-5',
    question: 'What payment methods does Leteski support?',
    answer:
      'By UPI, Credit Card, Debit Card, Net Banking, almost every other payment methods. In simple words, you can directly call and pay the amount, but at time our team members should be free another wise, you have to wait. Whenever they free, they call you back.',
  },
  {
    id: 'faq-6',
    question: 'How do I get paid on Leteski?',
    answer:
      'By UPI, Credit Card, Debit Card, Net Banking, almost every other payment methods. It up to you, how you want. Like by UPI, transfer to account, or any other.',
  },
  {
    id: 'faq-7',
    question: 'What skills can I exchange on Leteski?',
    answer:
      'Every skill that you have but first, it will be verified that in actual you have skills or you are pretending to have. Because some people do over smartness they upload fake documents but we want to tell you that we go through every profile and check by our own side that person is having original degree or not.',
  },
  {
    id: 'faq-8',
    question: 'Is Leteski safe and secure?',
    answer:
      'If we talk technically our website have SSL certificate. In simple words, you are totally secure from every side.',
  },
  {
    id: 'faq-9',
    question: 'Is Leteski free to use?',
    answer:
      'Yes, absolutely free. Just visit as a social media platforms. Additionally, you will see what you like, and they no one will stop or gonna stop you from learning that specific skill.',
  },
  {
    id: 'faq-10',
    question: 'Why someone should use Leteski.',
    answer:
      "Leteski is a brilliant learning & teaching platform, that's why. Further, you can earn real money through the platform.",
  },
  {
    id: 'faq-11',
    question: 'How users can teach and learn without relying exclusively on traditional paid courses.',
    answer:
      'The main motive behind the "Leteski" platform is this only. There are so many people all across the India or you can say worldwide, they not have that much money to invest in Education.',
  },
  {
    id: 'faq-12',
    question: 'What Is Leteski?',
    answer:
      'Leteski is platform where you can teach, learn, and earn. For example: You know graphic designing and someone out there know YouTube SEO. You can learn the specific skills you want by paying fees or you can teach that person, the skill he wants to learn. Then no money is required to learn.',
  },
  {
    id: 'faq-13',
    question: 'How do I withdraw earnings on Leteski?',
    answer:
      "You can withdraw your available earnings through Leteski's withdrawal option. Simply add your bank details, enter the withdrawal amount, and submit your request, subject to applicable withdrawal terms.",
  },
  {
    id: 'faq-14',
    question: 'How many credits do you earn per swap or class?',
    answer:
      'Credits earned on Leteski depend on the class or skill-swap arrangement. You can use your credits to learn new skills or withdraw eligible earnings as money.',
  },
  {
    id: 'faq-15',
    question: 'Does Leteski charge a platform commission or fee on payouts?',
    answer:
      'Yes. Leteski charges teachers a 20% commission on their earnings, which includes the platform fee. The remaining 80% goes to the teacher.',
  },
  {
    id: 'faq-16',
    question: 'What is the minimum withdrawal amount, and which Indian payment methods (UPI, bank transfer) are supported?',
    answer:
      'Currently, Leteski does not have a minimum withdrawal limit. Teachers can withdraw their available earnings without meeting a minimum balance requirement. Multiple payment methods are available, including UPI and bank transfers.',
  },
];

export const HOMEPAGE_FAQ_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: HOMEPAGE_FAQS.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
};

export const SWAP_FAQS: FAQItem[] = [
  {
    id: 'swap-faq-1',
    question: 'How does skill swapping work on Leteski?',
    answer:
      'You list what you can teach and choose what you want to learn. Our matching algorithm connects you with compatible partners. Once both agree to an exchange proposal, you schedule sessions and learn from each other via built-in live video calls — without any money changing hands.',
  },
  {
    id: 'swap-faq-2',
    question: 'Is skill swapping really 100% cashless?',
    answer:
      'Yes! Skill swapping on Leteski is completely free of money. You trade your time, skills, and knowledge in return for another member teaching you what they know.',
  },
  {
    id: 'swap-faq-3',
    question: 'What if someone does not show up for a scheduled exchange?',
    answer:
      'Leteski tracks attendance and punctuality through our Trust Score system. If an exchange partner misses a scheduled session without advance notice, their Trust Score is penalized, and you can easily reschedule or match with another partner.',
  },
  {
    id: 'swap-faq-4',
    question: 'What is the Trust Score and how does it protect users?',
    answer:
      'The Trust Score measures profile verifications (identity, email, LinkedIn), exchange completion history, and real ratings from previous partners to ensure everyone trades skills in a safe, accountable community.',
  },
  {
    id: 'swap-faq-5',
    question: 'Can I swap multiple different skills with different people?',
    answer:
      'Yes! You can list multiple skills you are able to teach (e.g. Python coding, yoga, and conversational Hindi) and exchange them with different learners across the platform.',
  },
];

export const SWAP_FAQ_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: SWAP_FAQS.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
};
