<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

Artisan::command('exxa:owner {email} {--name=Administrator}', function () {
    $password = $this->secret('Password (minimum 12 characters)');
    if (strlen($password ?? '') < 12) {
        $this->error('Password must contain at least 12 characters.');

        return 1;
    }
    User::updateOrCreate(['email' => strtolower($this->argument('email'))], ['name' => $this->option('name'), 'password' => Hash::make($password), 'role' => 'owner', 'is_active' => true]);
    $this->info('Owner account saved.');
});
