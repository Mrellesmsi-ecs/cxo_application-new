export type AuthStackParamList = {
  Login: undefined;
};
export type MainTabParamList = {
  Home: undefined;
  Search: undefined;
  Events: undefined;
  Profile: undefined;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  token: string;
  qrCode?: string;
};
