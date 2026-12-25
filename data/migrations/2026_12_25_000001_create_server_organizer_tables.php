<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Per-user custom server folders with identity color and priority position
        Schema::create('server_organizer_groups', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('user_id');
            $table->string('name', 100);
            $table->string('color', 32)->default('cyan');
            $table->unsignedInteger('position')->default(0);
            $table->boolean('is_collapsed')->default(false);
            $table->timestamps();

            $table->foreign('user_id')
                ->references('id')
                ->on('users')
                ->onDelete('cascade');

            $table->index(['user_id', 'position']);
        });

        // 2. Server-to-folder mapping per user
        Schema::create('server_organizer_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('user_id');
            $table->unsignedBigInteger('group_id');
            $table->char('server_uuid', 36);
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();

            $table->foreign('user_id')
                ->references('id')
                ->on('users')
                ->onDelete('cascade');

            $table->foreign('group_id')
                ->references('id')
                ->on('server_organizer_groups')
                ->onDelete('cascade');

            // Each server belongs to at most one folder per user for clean reassignment
            $table->unique(['user_id', 'server_uuid']);
            $table->index(['group_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('server_organizer_items');
        Schema::dropIfExists('server_organizer_groups');
    }
};