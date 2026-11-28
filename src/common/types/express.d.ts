import type { UserDocument } from "../../DB/models/user.model.ts";
import type { TokenPayload } from "../security/token.security.ts";

declare global {
  namespace Express {
    interface Request {
      user?: UserDocument;
      payload?: TokenPayload;
      validateData?: unknown;
    }

    namespace Multer {
      interface File {
        finalPath?: string;
      }
    }
  }
}
