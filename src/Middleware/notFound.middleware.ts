import type { Request, Response } from "express";

function notFoundMiddleware(req: Request, res: Response) {
  res.status(404).json({ msg: `INVALID URL ${req.url} OR METHOD` });
}

export default notFoundMiddleware;
