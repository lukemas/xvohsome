<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Release;

class ReleaseSeeder extends Seeder
{
    public function run(): void
    {
        $data = [
            [
                'id' => 'xv-2025-01',
                'title' => 'evo99',
                'year' => 2025,
                'date' => '2025-05-09',
                'type' => 'Single',
                'cover' => '/storage/covers/evo99.png',
                'tags' => ['lofi house','deep','tape'],
                'links' => [
                    'spotify' => 'https://open.spotify.com/',
                    'youtube' => 'https://youtube.com/',
                    'bandcamp' => 'https://bandcamp.com/',
                ],
            ],
            [
                'id' => 'xv-2025-02',
                'title' => 'you and me',
                'year' => 2025,
                'date' => '2025-07-11',
                'type' => 'Single',
               'cover' => '/storage/covers/youandme.jpg',
                'tags' => ['club','analog'],
                'links' => [
                    'spotify' => 'https://open.spotify.com/',
                    'youtube' => 'https://youtube.com/',
                ],
            ],
            [
                'id' => 'xv-2024-01',
                'title' => '2332',
                'year' => 2024,
                'date' => '2024-02-23',
                'type' => 'EP',
                'cover' => '/storage/covers/2332.png',
                'tags' => ['lofi','deep'],
                'links' => [
                    'spotify' => 'https://open.spotify.com/',
                    'youtube' => 'https://youtube.com/',
                    'bandcamp' => 'https://bandcamp.com/',
                ],
            ],

        ];

        foreach ($data as $row) {
            Release::updateOrCreate(['id' => $row['id']], $row);
        }
    }
}
