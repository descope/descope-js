import { Descope } from '@descope/nextjs-sdk';
import { getReturnTo } from '@descope/nextjs-sdk/server'; // eslint-disable-line
import React from 'react';

// Sends the user back to the page they asked for (e.g. /admin), or to / if there isn't one
const Page = async () => (
	<div>
		<h1>Sign in</h1>
		<Descope
			flowId={process.env.NEXT_PUBLIC_DESCOPE_FLOW_ID || 'sign-up-or-in'}
			redirectAfterSuccess={await getReturnTo()}
		/>
	</div>
);

export default Page;
