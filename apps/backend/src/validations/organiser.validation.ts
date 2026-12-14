import { z } from 'zod'

export const emailRegex = /^(?!\.)(?!.*\.\.)[a-z0-9._%+-]{1,64}(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/
const passwordRegex = /^(?=\S{8,128}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).*$/
export const nameRegex = /^[A-Za-z0-9][A-Za-z0-9 .,'&()-]*$/

const registerSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .min(5, 'Email is too short')
    .max(254, 'Email is too long')
    .regex(emailRegex, 'Enter a valid email address'),

  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must contain at least 8 characters')
    .max(72, 'Password must not exceed 128 characters')
    .regex(
      passwordRegex,
      'Password must contain uppercase and lowercase letters, a number, and a special character, with no spaces',
    ),

  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must contain at least 2 characters')
    .max(100, 'Name must not exceed 100 characters')
    .regex(nameRegex, 'Name contains invalid characters'),
})

const loginSchema = z
  .object({
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .toLowerCase()
      .min(5, 'Email is too short')
      .max(254, 'Email is too long')
      .regex(emailRegex, 'Enter a valid email address'),

    password: z
      .string({ required_error: 'Password is required' })
      .min(8, 'Password must contain at least 8 characters')
      .max(72, 'Password must not exceed 128 characters')
      .regex(
        passwordRegex,
        'Password must contain uppercase and lowercase letters, a number, and a special character, with no spaces',
      ),
  })


const oauthCallbackSchema = z
  .object({
    code: z
      .string({ required_error: 'Authorization code is required' })
      .min(1, 'Authorization code cannot be empty')
      .max(2048, 'Authorization code is too long')
      .trim(),

    state: z
      .string({ required_error: 'OAuth state is required' })
      .length(64, 'Invalid OAuth state')
      .regex(/^[a-f0-9]{64}$/, 'Invalid OAuth state format'),
  })


const verifyEmailSchema = z
  .object({
    token: z
      .string({
        required_error: 'Verification token is required',
        invalid_type_error: 'Verification token must be a string',
      })
      .length(64, 'Invalid verification token length')
      .regex(/^[a-f0-9]{64}$/, 'Invalid verification token format'),
  })
  

const resendVerificationSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .min(5, 'Email is too short')
    .max(254, 'Email is too long')
    .regex(emailRegex, 'Enter a valid email address'),
})

const securityPinSchema = z.object({
  pin: z
    .string()
    .length(6, 'PIN must be exactly 6 digits')
    .regex(/^\d{6}$/, 'PIN must contain only digits'),
});



export { registerSchema , loginSchema, oauthCallbackSchema, verifyEmailSchema, resendVerificationSchema, securityPinSchema}