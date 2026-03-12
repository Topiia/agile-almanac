export const emailService = {
  /**
   * Simulate sending a password reset email
   * In production, this would integrate with an email service provider
   * @param email - The recipient's email address
   * @param token - The password reset token
   */
  sendPasswordResetEmail(email: string, token: string): void {
    console.log('=== PASSWORD RESET EMAIL ===');
    console.log(`To: ${email}`);
    console.log(`Reset Token: ${token}`);
    console.log(`Reset Link: ${process.env.CLIENT_URL || 'http://localhost:3000'}/reset-password?token=${token}`);
    console.log('============================');
  },
};
