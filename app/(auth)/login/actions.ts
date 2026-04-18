'use server'

import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export async function login(formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  if (!email || !password) {
    return { error: 'Email and password are required' }
  }

  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    return { error: error.message }
  }

  console.log("Login successful for:", email)
  return { success: true, type: 'login' }
}

export async function signup(formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const firstName = formData.get('firstName') as string
  const lastName = formData.get('lastName') as string
  const age = formData.get('age') as string

  console.log("Signup attempt for:", email)

  if (!email || !password || !firstName || !lastName || !age) {
    return { error: 'All fields are required' }
  }

  const supabase = await createClient()

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        first_name: firstName,
        last_name: lastName,
        age: parseInt(age, 10)
      }
    }
  })

  if (error) {
    console.error("Signup error:", error.message)
    return { error: error.message }
  }
  
  if (data.user && data.session === null) {
    console.log("Signup successful, email verification required for:", email)
    return { 
      success: true, 
      type: 'signup', 
      message: 'Please check your email to confirm your account before logging in.' 
    }
  }
  
  console.log("Signup successful, auto-logged in for:", email)
  return { success: true, type: 'login' }
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
