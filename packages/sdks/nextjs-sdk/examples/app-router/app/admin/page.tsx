import React from 'react';
import { session } from '@descope/nextjs-sdk/server'; // eslint-disable-line

// Private route the user should return to after login
const Page = async () => {
	const sessionRes = await session();
	return (
		<div>
			<h1>Admin</h1>
			<p>{sessionRes ? 'Valid session' : 'No valid session'}</p>
		</div>
	);
};

export default Page;
