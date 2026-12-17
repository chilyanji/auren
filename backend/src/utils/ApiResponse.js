/* One response shape for the whole API, so the frontend never has to
   guess where the payload lives.

   Success:  { success: true,  data, message?, meta? }
   Failure:  { success: false, message, details? } */

export const sendSuccess = (res, { data = null, message = null, meta = null, status = 200 } = {}) =>
  res.status(status).json({
    success: true,
    ...(message ? { message } : {}),
    ...(meta ? { meta } : {}),
    data,
  });