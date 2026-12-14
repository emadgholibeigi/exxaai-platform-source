<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;

class AuthController extends Controller
{
    public function loginForm()
    {
        return view('admin.login');
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => ['required', 'email', 'max:254'], 'password' => ['required', 'string', 'max:1000']]);
        $data['email'] = mb_strtolower(trim($data['email']));
        $key = 'login:'.hash_hmac('sha256', $data['email'].'|'.$request->ip(), config('app.key'));
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return back()->withErrors(['email' => 'تلاش‌های ورود زیاد است؛ یک دقیقه بعد دوباره تلاش کنید.']);
        }
        RateLimiter::hit($key, 60);
        if (! Auth::attempt($data + ['is_active' => true], false)) {
            return back()->withErrors(['email' => 'ایمیل یا رمز عبور درست نیست.'])->withInput(['email' => $data['email']]);
        }
        RateLimiter::clear($key);
        $request->session()->regenerate();
        $request->session()->put('auth_password_hash', Auth::user()->password);

        return redirect()->intended('/admin/');
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/admin/login/');
    }
}
