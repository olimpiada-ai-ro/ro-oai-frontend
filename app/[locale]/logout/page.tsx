import { Logout, LogoutLoading } from '@/components/logout';
import { Suspense } from 'react';
import { withMessages } from '@/lib/page-messages';

async function LogoutPage() {
    return (
        <Suspense fallback={<LogoutLoading />}>
            <Logout />
        </Suspense>
    );
}

export default withMessages(['auth'], LogoutPage);
