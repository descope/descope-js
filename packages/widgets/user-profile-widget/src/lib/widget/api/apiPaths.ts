export const apiPaths = {
  user: {
    me: '/v1/auth/me',
    devices: '/v1/mgmt/user/trusteddevices/list',
    passkeys: '/v1/mgmt/user/passkeys/list',
    selectTenant: '/v1/auth/tenant/select',
  },
  consents: {
    search: '/v1/mgmt/thirdparty/consents/search',
  },
};
