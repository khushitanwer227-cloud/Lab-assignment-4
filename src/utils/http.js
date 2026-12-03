export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// route(async (req,res)=>{...}) - async errors flow to errorHandler
export const route = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const notFound = (req, res) => res.status(404).json({ message: 'Route not found' });

export const errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Server error';
  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid id';
  } else if (err.code === 11000) {
    status = 409;
    message = 'Username or email already exists';
  }
  if (status === 500) console.error(err);
  res.status(status).json({ message });
};
