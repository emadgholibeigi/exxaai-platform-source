<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 12)->default('editor');
            $table->boolean('is_active')->default(true);
        });
        Schema::create('site_profiles', function (Blueprint $table) {
            $table->id();
            $table->string('email')->default('hello@exxa.ai');
            $table->string('location_fa', 160)->default('ایران · جهانی');
            $table->string('location_en', 160)->default('Iran · Worldwide');
            foreach (['instagram', 'linkedin', 'x', 'telegram'] as $channel) {
                $table->string($channel.'_url', 2048)->default('');
            }
            $table->timestamps();
        });
        Schema::create('founders', function (Blueprint $table) {
            $table->id();
            foreach (['name' => 120, 'role' => 120, 'quote' => 280] as $field => $length) {
                $table->string($field.'_fa', $length)->default('');
                $table->string($field.'_en', $length)->default('');
            }
            $table->text('bio_fa');
            $table->text('bio_en');
            $table->string('portrait')->default('');
            $table->string('linkedin_url', 2048)->default('');
            $table->string('email')->default('');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 180)->unique();
            foreach (['title', 'kicker'] as $field) {
                foreach (['fa', 'en'] as $lang) {
                    $table->string($field.'_'.$lang, 160)->default('');
                }
            }
            foreach (['summary', 'description'] as $field) {
                foreach (['fa', 'en'] as $lang) {
                    $table->text($field.'_'.$lang);
                }
            }
            $table->string('cover_image')->default('');
            $table->string('preview_video')->default('');
            $table->string('external_url', 2048)->default('');
            $table->string('tech_stack', 300)->default('');
            $table->unsignedSmallInteger('year')->nullable();
            $table->string('accent_color', 7)->default('#8B5CF6');
            $table->unsignedSmallInteger('order')->default(0);
            $table->boolean('is_featured')->default(true);
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['is_published', 'is_featured', 'order']);
        });
        Schema::create('project_media', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->string('image')->default('');
            $table->string('video')->default('');
            $table->string('caption_fa', 220)->default('');
            $table->string('caption_en', 220)->default('');
            $table->unsignedSmallInteger('order')->default(0);
            $table->timestamps();
        });
        Schema::create('contact_inquiries', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('phone', 20)->default('');
            $table->string('email')->default('');
            $table->string('company', 160)->default('');
            $table->text('message');
            $table->string('language', 2);
            $table->boolean('is_read')->default(false);
            $table->timestamps();
            $table->index(['is_read', 'created_at']);
        });
        Schema::create('site_visit_dailies', function (Blueprint $table) {
            $table->date('date')->primary();
            $table->unsignedBigInteger('views')->default(0);
        });
        Schema::create('active_visitors', function (Blueprint $table) {
            $table->string('visitor_hash', 64)->primary();
            $table->timestamp('first_seen');
            $table->timestamp('last_seen')->index();
        });
        Schema::create('visit_source_dailies', function (Blueprint $table) {
            $table->id();
            $table->date('date')->index();
            $table->string('source_key', 64);
            $table->string('category', 24);
            $table->string('domain', 253)->default('');
            $table->string('utm_source', 64)->default('');
            $table->string('utm_medium', 32)->default('');
            $table->string('utm_campaign', 96)->default('');
            $table->unsignedBigInteger('views')->default(0);
            $table->unique(['date', 'source_key']);
        });
        Schema::create('page_visit_dailies', function (Blueprint $table) {
            $table->id();
            $table->date('date')->index();
            $table->string('page_key', 64);
            $table->string('path', 512);
            $table->string('language', 2);
            $table->unsignedBigInteger('views')->default(0);
            $table->unique(['date', 'page_key']);
        });
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 80);
            $table->json('details')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['audit_logs', 'page_visit_dailies', 'visit_source_dailies', 'active_visitors', 'site_visit_dailies', 'contact_inquiries', 'project_media', 'projects', 'founders', 'site_profiles'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['role', 'is_active']));
    }
};
