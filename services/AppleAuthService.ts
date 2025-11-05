// import { jwtVerify, createRemoteJWKSet } from 'jose';

// class AppleAuthService {
//   private jwks = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));
//   private clientId = process.env.APPLE_CLIENT_ID!;

//   async verifyAppleToken(idToken: string) {
//     try {
//       const { payload } = await jwtVerify(idToken, this.jwks, {
//         issuer: 'https://appleid.apple.com',
//         audience: this.clientId,
//       });

//       return {
//         appleId: payload.sub,
//         email: payload.email || null,
//         fullName: payload.name || null,
//         isEmailVerified: payload.email_verified === 'true' || payload.email_verified === true,
//         raw: payload,
//       };
//     } catch (err: any) {
//       console.error('Apple token verification failed:', err.message);
//       throw new Error('Invalid Apple token');
//     }
//   }
// }

// export default new AppleAuthService();
