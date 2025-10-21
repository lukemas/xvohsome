<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('releases', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('title');
            $table->unsignedSmallInteger('year')->index();
            $table->date('date')->index();
            $table->enum('type', ['Single','EP','Album','Live']);
            $table->string('cover'); // np. ścieżka w /storage lub pełny URL CDN
            $table->json('tags')->nullable();
            $table->json('links')->nullable(); // {spotify, youtube, bandcamp, apple}
            $table->timestamps();
        });
    }
    public function down(): void {
        Schema::dropIfExists('releases');
    }
};
