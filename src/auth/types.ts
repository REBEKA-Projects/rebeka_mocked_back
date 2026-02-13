/**
 * User identity extracted from GetPara JWT (payload.sub + data.wallets).
 */
export type AuthUser = {
  userId: string;
  wallet?: string;
};
