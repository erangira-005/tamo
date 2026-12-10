/* An error with an HTTP status code, e.g. 404 Not Found or 400 Bad Request.
   Throw one anywhere in a route; the error handler in app.js turns it into JSON. */

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const badRequest = (msg) => new HttpError(400, msg);
const unauthorized = (msg = 'Please log in first.') => new HttpError(401, msg);
const forbidden = (msg = 'You can’t change this list.') => new HttpError(403, msg);
const notFound = (msg = 'Not found.') => new HttpError(404, msg);

module.exports = { HttpError, badRequest, unauthorized, forbidden, notFound };
