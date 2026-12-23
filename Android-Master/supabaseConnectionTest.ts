import { supabase } from './supabaseClient';

async function testSupabaseConnection() {
  const { error } = await supabase.auth.getSession();

  if (error) {
    console.error('SUPABASE_TEST_ERROR:', error.message);
    return;
  }

  console.log('SUPABASE_CONNECTION_OK');
}

testSupabaseConnection();
