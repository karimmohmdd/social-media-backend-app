import type { Response } from "express";

type SuccessResponseOptions = {
  res: Response;
  data?: unknown;
  msg?: string;
  statusCode?: number;
};

export const successResponse = ({
  res,
  data,
  msg = "done",
  statusCode = 200,
}: SuccessResponseOptions) => {
  return res.status(statusCode).json({ status: "success", msg, data });
};
