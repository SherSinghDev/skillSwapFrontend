// Web-safe stub that completely eliminates @react-native-firebase/auth and @react-native-firebase/app from the web bundle
const dummyAuth = () => ({
  currentUser: null,
  signOut: async () => {},
});

export default dummyAuth;
export const getAuth = dummyAuth;
export const GoogleAuthProvider = {
  credential: () => ({}),
};
export const signInWithCredential = async () => ({ user: null });
