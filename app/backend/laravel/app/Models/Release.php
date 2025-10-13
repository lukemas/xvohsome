<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Release extends Model
{
    // klucz to string, bez auto-increment i bez UUID
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = ['title','year','date','type','cover','tags','links'];
    protected $casts = [
        'date'  => 'date:Y-m-d',
        'tags'  => 'array',
        'links' => 'array',
    ];
}
