const { Resend } = require('resend');
const { env } = require('./env');

let resendInstance = null;

function getResendClient() {
  if (resendInstance) {
    return resendInstance;
  }
  if (!env.resendApiKey) {
    const err = new Error(
      'Resend is not configured. Set RESEND_API_KEY in backend/.env.'
    );
    err.statusCode = 500;
    throw err;
  }
  resendInstance = new Resend(env.resendApiKey);
  return resendInstance;
}

function setResendClientForTesting(client) {
  resendInstance = client;
}

module.exports = {
  getResendClient,
  setResendClientForTesting,
};

