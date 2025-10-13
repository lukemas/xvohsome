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
                'title' => 'Future Classics Vol. 2',
                'year' => 2025,
                'date' => '2025-09-05',
                'type' => 'EP',
                'cover' => '/images/future-classics-vol2.jpg',
                'tags' => ['lofi house','deep','tape'],
                'links' => [
                    'spotify' => 'https://open.spotify.com/',
                    'youtube' => 'https://youtube.com/',
                    'bandcamp' => 'https://bandcamp.com/',
                ],
            ],
            [
                'id' => 'xv-2025-02',
                'title' => 'Midnight Chrome',
                'year' => 2025,
                'date' => '2025-06-21',
                'type' => 'Single',
                'cover' => '/images/midnight-chrome.jpg',
                'tags' => ['club','analog'],
                'links' => [
                    'spotify' => 'https://open.spotify.com/',
                    'youtube' => 'https://youtube.com/',
                ],
            ],
            [
                'id' => 'xv-2024-01',
                'title' => 'Neon Dust',
                'year' => 2024,
                'date' => '2024-11-10',
                'type' => 'EP',
                'cover' => '/images/neon-dust.jpg',
                'tags' => ['lofi','deep'],
                'links' => [
                    'spotify' => 'https://open.spotify.com/',
                    'youtube' => 'https://youtube.com/',
                    'bandcamp' => 'https://bandcamp.com/',
                ],
            ],
            [
                'id' => 'xv-2024-02',
                'title' => 'Dial-Up Dreasdms',
                'year' => 2024,
                'date' => '2024-05-03',
                'type' => 'Single',
                'cover' => '/images/dialup-dreams.jpg',
                'tags' => ['y2k','retro-future'],
                'links' => [
                    'spotify' => 'https://open.spotify.com/',
                ],
            ],
        ];

        foreach ($data as $row) {
            Release::updateOrCreate(['id' => $row['id']], $row);
        }
    }
}
