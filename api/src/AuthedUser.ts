export interface AuthedUser {
  sub: string;
  username: string;
  groups: string[];
  clientId: string;
}
