/**
 * Robots.txt Route
 *
 * Next.js route handler for generating robots.txt
 *
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
 */

import { MetadataRoute } from 'next';
import { generateRobotsConfig } from '@/lib/seo/robots';

// Next.js emits consecutive User-Agent lines for crawlers sharing one policy.
export default function robots(): MetadataRoute.Robots {
    return generateRobotsConfig();
}
