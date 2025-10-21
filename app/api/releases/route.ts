import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // Get the search params from the request
    const { searchParams } = new URL(request.url);
    
    // Build the Laravel API URL
    // Laravel backend is running on nginx service in Docker
    const laravelUrl = process.env.LARAVEL_API_URL || 'http://nginx:80';
    const apiUrl = `${laravelUrl}/api/releases?${searchParams.toString()}`;
    
    // Forward the request to Laravel
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Laravel API responded with status: ${response.status}`);
    }

    const data = await response.json();
    
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error proxying to Laravel API:', error);
    return NextResponse.json(
      { error: 'Failed to fetch releases' },
      { status: 500 }
    );
  }
}
