// eslint-disable-next-line import/prefer-default-export
export const getCookie = (name: string): string | undefined => {
	const value = document.cookie
		.split('; ')
		.find((c) => c.startsWith(`${name}=`))
		?.slice(name.length + 1);
	try {
		return value && decodeURIComponent(value);
	} catch {
		return undefined; // malformed encoding
	}
};
