export type AuthStackParamList = {
  Login: undefined;
};
export type MainTabParamList = {
  Home: undefined;
  Search: undefined;
  Events: undefined;
  Profile: undefined;
  Messages: { eventId?: string | number } | undefined;
};

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  token: string;
  qrCode?: string;
}
