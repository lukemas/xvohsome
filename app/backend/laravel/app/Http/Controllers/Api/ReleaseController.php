<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Release;

class ReleaseController extends Controller
{
    public function index(Request $request)
    {
        $year = $request->integer('year');

        $q = Release::query();
        if ($year) {
            $q->where('year', $year);
        }

        return $q->orderByDesc('year')->orderByDesc('date')->get();
    }
}
