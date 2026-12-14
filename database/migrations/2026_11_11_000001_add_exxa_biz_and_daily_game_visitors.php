<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_page_daily_visitors', function (Blueprint $table) {
            $table->date('visit_date');
            $table->string('visitor_hash', 64);
            $table->primary(['visit_date', 'visitor_hash']);
        });

        if (DB::table('projects')->exists() && ! DB::table('projects')->where('slug', 'exxa-biz')->exists()) {
            $now = now();
            DB::table('projects')->insert([
                'slug' => 'exxa-biz',
                'title_fa' => 'اکسا بیز',
                'title_en' => 'Exxa Biz',
                'kicker_fa' => 'مدیریت یکپارچهٔ کسب‌وکارهای کوچک',
                'kicker_en' => 'Connected business management for small teams',
                'summary_fa' => 'تجربه‌ای یکپارچه برای سامان‌دهی فروش، موجودی، امور مالی و هماهنگی تیم در مسیر روزانهٔ کسب‌وکار.',
                'summary_en' => 'A connected experience for organizing sales, inventory, finances, and team coordination across everyday business operations.',
                'description_fa' => 'اکسا بیز برای کسب‌وکارهایی طراحی شده که می‌خواهند کارهای روزمره را در تجربه‌ای روشن و هماهنگ پیش ببرند. از پیگیری فروش و موجودی تا ثبت‌های مالی و همکاری تیم، تمرکز محصول بر نظم عملیاتی، دسترسی به اطلاعات قابل اتکا و تصمیم‌گیری آگاهانه است.',
                'description_en' => 'Exxa Biz is designed for businesses that want to run everyday work through a clear, connected experience. From sales and inventory to financial records and team collaboration, the product focuses on operational clarity, dependable access to information, and informed decisions.',
                'cover_image' => '',
                'preview_video' => '',
                'external_url' => '',
                'tech_stack' => '',
                'year' => 2026,
                'accent_color' => '#A8A2FF',
                'order' => 9,
                'is_featured' => true,
                'is_published' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('game_page_daily_visitors');
    }
};
