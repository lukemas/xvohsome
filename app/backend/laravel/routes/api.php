<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\ReleaseController;

Route::get('/ping', fn () => ['ok' => true]);

Route::get('/releases', [ReleaseController::class, 'index']);
