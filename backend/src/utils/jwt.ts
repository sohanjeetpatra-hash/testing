import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  throw new Error("JWT_SECRET must be set (see .env.example)");
}

export interface TokenPayload {
  userId: string;
  email: string;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, SECRET as string, { expiresIn: "7d" });
}

export function verifyToken(token: string): TokenPayload {
  // jwt.verify's return type (string | JwtPayload) shares no properties with
  // our TokenPayload, so TS rejects a direct `as` cast between them — route
  // through `unknown` deliberately rather than loosen the real return type.
  return jwt.verify(token, SECRET as string) as unknown as TokenPayload;
}
