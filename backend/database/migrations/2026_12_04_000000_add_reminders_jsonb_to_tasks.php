<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("ALTER TABLE tasks ADD COLUMN reminders jsonb NOT NULL DEFAULT '[]'::jsonb");
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE tasks DROP COLUMN IF EXISTS reminders');
    }
};
