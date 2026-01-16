const nodemailer = require('nodemailer');

// Create a transporter object using the default SMTP transport
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.mailtrap.io',
  port: process.env.EMAIL_PORT || 2525,
  auth: {
    user: process.env.EMAIL_USERNAME || 'your_mailtrap_username',
    pass: process.env.EMAIL_PASSWORD || 'your_mailtrap_password'
  }
});

// For development - log emails to console in development
if (process.env.NODE_ENV === 'development') {
  transporter.verify(function(error, success) {
    if (error) {
      console.error('SMTP Connection Error:', error);
    } else {
      console.log('SMTP Server is ready to take our messages');
    }
  });
}

// Send email function
exports.sendEmail = async (options) => {
  // 1) Define email options
  const mailOptions = {
    from: `"${process.env.EMAIL_FROM_NAME || 'Payroll System'}" <${process.env.EMAIL_FROM || 'noreply@payroll.com'}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html || options.message // Use HTML version if provided, otherwise use text
  };

  // 2) In development, log the email instead of sending it
  if (process.env.NODE_ENV === 'development') {
    console.log('Email would be sent:', {
      to: mailOptions.to,
      subject: mailOptions.subject,
      message: mailOptions.text
    });
    return Promise.resolve();
  }

  // 3) In production, send the actual email
  return await transporter.sendMail(mailOptions);
};

// Email template for password reset
exports.getPasswordResetTemplate = (user, resetUrl) => {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background-color: #4a6fa5; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background-color: #f9f9f9; }
          .button {
            display: inline-block; 
            padding: 10px 20px; 
            background-color: #4a6fa5; 
            color: white; 
            text-decoration: none; 
            border-radius: 5px;
            margin: 15px 0;
          }
          .footer { 
            margin-top: 20px; 
            font-size: 12px; 
            text-align: center; 
            color: #777; 
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Password Reset Request</h1>
          </div>
          <div class="content">
            <p>Hello ${user.username || 'User'},</p>
            <p>You recently requested to reset your password. Click the button below to reset it:</p>
            <p style="text-align: center;">
              <a href="${resetUrl}" class="button">Reset Password</a>
            </p>
            <p>If you didn't request this, please ignore this email. Your password will remain unchanged.</p>
            <p>This password reset link is only valid for the next 10 minutes.</p>
          </div>
          <div class="footer">
            <p>If you're having trouble with the button, copy and paste this link into your browser:</p>
            <p>${resetUrl}</p>
          </div>
        </div>
      </body>
    </html>
  `;
};

// Email template for email verification
exports.getEmailVerificationTemplate = (user, verifyUrl) => {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background-color: #4CAF50; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background-color: #f9f9f9; }
          .button {
            display: inline-block; 
            padding: 10px 20px; 
            background-color: #4CAF50; 
            color: white; 
            text-decoration: none; 
            border-radius: 5px;
            margin: 15px 0;
          }
          .footer { 
            margin-top: 20px; 
            font-size: 12px; 
            text-align: center; 
            color: #777; 
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Verify Your Email</h1>
          </div>
          <div class="content">
            <p>Hello ${user.username || 'New User'},</p>
            <p>Thank you for registering! Please verify your email address by clicking the button below:</p>
            <p style="text-align: center;">
              <a href="${verifyUrl}" class="button">Verify Email</a>
            </p>
            <p>If you didn't create an account with us, you can safely ignore this email.</p>
          </div>
          <div class="footer">
            <p>If you're having trouble with the button, copy and paste this link into your browser:</p>
            <p>${verifyUrl}</p>
          </div>
        </div>
      </body>
    </html>
  `;
};
