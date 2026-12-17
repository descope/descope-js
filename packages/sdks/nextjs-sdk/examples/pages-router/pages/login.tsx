import { Descope } from '@descope/nextjs-sdk';
import { useSession } from '@descope/nextjs-sdk/client';
import { getReturnTo } from '@descope/nextjs-sdk/server';
import type { GetServerSideProps } from 'next';
import React from 'react';

// The page the user asked for before being redirected to login, or / if there isn't one
export const getServerSideProps: GetServerSideProps = async ({ req }) => ({
	props: { returnTo: await getReturnTo('/', req) }
});

export default ({ returnTo }: { returnTo: string }) => {
	useSession();
	return (
		<div>
			<h1>Pages Router Login</h1>
			<Descope
				flowId={process.env.NEXT_PUBLIC_DESCOPE_FLOW_ID || 'sign-up-or-in'}
				redirectAfterSuccess={returnTo}
			/>
		</div>
	);
};
