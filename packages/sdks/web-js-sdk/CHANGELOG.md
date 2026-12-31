# Changelog

This file was generated using [@jscutlery/semver](https://github.com/jscutlery/semver).

## [1.59.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.58.6...web-js-sdk-1.59.0) (2026-12-31)

### Dependency Updates

* `core-js-sdk` updated to version `2.85.0`

### Features

* **web-component:** re-check live screen conditions while typing RELEASE ([#1596](https://github.com/descope/descope-js/issues/1596)) ([ef6ff97](https://github.com/descope/descope-js/commit/ef6ff97337d6cc4f05783bb00455321b93ee46cb)), closes [backend#4349](https://github.com/descope/backend/issues/4349) [descope/backend#5028](https://github.com/descope/backend/issues/5028)

## [1.58.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.58.5...web-js-sdk-1.58.6) (2026-12-25)

### Dependency Updates

* `core-js-sdk` updated to version `2.84.0`
## [1.58.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.58.4...web-js-sdk-1.58.5) (2026-12-24)


### Bug Fixes

* **web-js-sdk:** keep the latest flow state after a failed next response RELEASE ([#1632](https://github.com/descope/descope-js/issues/1632)) ([5792de8](https://github.com/descope/descope-js/commit/5792de808692769736a49ff7275d35eca2d540c6))
* **web-js-sdk:** refresh an OIDC session only at the OIDC token endpoint ([#1628](https://github.com/descope/descope-js/issues/1628)) ([794c64d](https://github.com/descope/descope-js/commit/794c64d8e58e80e211a947a9b682d375843256c7))

## [1.58.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.58.3...web-js-sdk-1.58.4) (2026-12-24)


### Bug Fixes

* SDK types compile without skipLibCheck or bundler resolution RELEASE ([#1627](https://github.com/descope/descope-js/issues/1627)) ([23b0639](https://github.com/descope/descope-js/commit/23b0639cf4ae7fbd1653568ee7b6fa82fca9b596)), closes [#1625](https://github.com/descope/descope-js/issues/1625) [#1068](https://github.com/descope/descope-js/issues/1068) [#1072](https://github.com/descope/descope-js/issues/1072) [#1077](https://github.com/descope/descope-js/issues/1077)

## [1.58.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.58.2...web-js-sdk-1.58.3) (2026-12-22)

### Dependency Updates

* `core-js-sdk` updated to version `2.83.0`
## [1.58.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.58.1...web-js-sdk-1.58.2) (2026-12-21)


### Bug Fixes

* **web-js-sdk:** serialize refreshes across tabs and share in-flight refresh ([#1593](https://github.com/descope/descope-js/issues/1593)) ([356b0ba](https://github.com/descope/descope-js/commit/356b0ba569bf2362d8c0fdab283786966fc632a6))

## [1.58.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.58.0...web-js-sdk-1.58.1) (2026-12-17)

### Dependency Updates

* `core-js-sdk` updated to version `2.82.0`

### Bug Fixes

* **web-js-sdk:** do not skip try-refresh when a DSLI cookie or readable refresh token exists ([#1558](https://github.com/descope/descope-js/issues/1558)) ([b3b661e](https://github.com/descope/descope-js/commit/b3b661e4ae0df141cd36496ff268283be6ed9f93))

## [1.58.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.57.1...web-js-sdk-1.58.0) (2026-12-10)


### Features

* **web-component:** data source requests for flow components RELEASE ([#1506](https://github.com/descope/descope-js/issues/1506)) ([acc7da0](https://github.com/descope/descope-js/commit/acc7da06095b68489dc35facd5243176a8f44d4d)), closes [content#2512](https://github.com/descope/content/issues/2512) [backend#2936](https://github.com/descope/backend/issues/2936)

## [1.57.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.57.0...web-js-sdk-1.57.1) (2026-12-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.81.0`
## [1.57.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.56.0...web-js-sdk-1.57.0) (2026-12-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.80.0`

### Features

* add wallet APIs and handle wallet flow steps ([#1582](https://github.com/descope/descope-js/issues/1582)) ([c05a8cf](https://github.com/descope/descope-js/commit/c05a8cfa23634e1a705737b1cf5040771752b555))


### Bug Fixes

* **web-sdk:** warn on refresh token storage and restrict redirects and p ([#1571](https://github.com/descope/descope-js/issues/1571)) ([8353671](https://github.com/descope/descope-js/commit/835367110e78575b791c9808e61b107c01c2cf34))

## [1.55.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.54.7...web-js-sdk-1.55.0) (2026-11-26)

### Dependency Updates

* `core-js-sdk` updated to version `2.79.0`

### Features

* **sdks:** add SSO single logout options to logout and logoutAll RELEASE ([#1568](https://github.com/descope/descope-js/issues/1568)) ([63b6e5b](https://github.com/descope/descope-js/commit/63b6e5b6e9abd03bfb38cad675b147f8e843b5f1))
* **web-js-sdk:** send authenticatorAttachment and add externalPasskey to JWTResponse ([#1563](https://github.com/descope/descope-js/issues/1563)) ([b03a9d2](https://github.com/descope/descope-js/commit/b03a9d27635db9a372321d062c12e03f815d3b89))

## [1.54.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.54.6...web-js-sdk-1.54.7) (2026-11-12)


### Bug Fixes

* **web-component:** keep the OIDC context when a magic link tab is refreshed RELEASE ([#1556](https://github.com/descope/descope-js/issues/1556)) ([8086e22](https://github.com/descope/descope-js/commit/8086e22a2557aa5b44841e222b1821e765fb73ce)), closes [#1514](https://github.com/descope/descope-js/issues/1514) [#1514](https://github.com/descope/descope-js/issues/1514) [#1514](https://github.com/descope/descope-js/issues/1514) [etc#460](https://github.com/descope/etc/issues/460) [etc#15556](https://github.com/descope/etc/issues/15556) [#1514](https://github.com/descope/descope-js/issues/1514) [#1514](https://github.com/descope/descope-js/issues/1514) [#1514](https://github.com/descope/descope-js/issues/1514) [#1514](https://github.com/descope/descope-js/issues/1514) [#1514](https://github.com/descope/descope-js/issues/1514) [#1514](https://github.com/descope/descope-js/issues/1514) [#1546](https://github.com/descope/descope-js/issues/1546)

## [1.54.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.54.5...web-js-sdk-1.54.6) (2026-11-08)

### Dependency Updates

* `core-js-sdk` updated to version `2.78.0`
## [1.54.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.54.4...web-js-sdk-1.54.5) (2026-11-03)


### Bug Fixes

* **web-js-sdk:** invalidate session when refresh token expires in an open tab ([#1538](https://github.com/descope/descope-js/issues/1538)) ([40eeb94](https://github.com/descope/descope-js/commit/40eeb94c6574b50663a4c3da5e46df50e7b54cae))

## [1.54.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.54.3...web-js-sdk-1.54.4) (2026-10-18)


### Bug Fixes

* **web-js-sdk:** catch background refresh rejections ([#1490](https://github.com/descope/descope-js/issues/1490)) ([3ed5b28](https://github.com/descope/descope-js/commit/3ed5b285e88fadbf984e125cf489c76dd1b6af8e)), closes [#1479](https://github.com/descope/descope-js/issues/1479)
* **web-js-sdk:** stop refreshing on tab return after refresh failed ([#1513](https://github.com/descope/descope-js/issues/1513)) ([ca77ee7](https://github.com/descope/descope-js/commit/ca77ee77266fd5aee8a266e30da5a36ffbeebad7))

## [1.54.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.54.2...web-js-sdk-1.54.3) (2026-10-17)

### Dependency Updates

* `core-js-sdk` updated to version `2.77.0`
## [1.54.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.54.1...web-js-sdk-1.54.2) (2026-10-12)

### Dependency Updates

* `core-js-sdk` updated to version `2.76.0`
## [1.54.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.54.0...web-js-sdk-1.54.1) (2026-10-06)

### Dependency Updates

* `core-js-sdk` updated to version `2.75.0`
## [1.54.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.53.2...web-js-sdk-1.54.0) (2026-09-27)

### Dependency Updates

* `core-js-sdk` updated to version `2.74.0`

### Features

* **core-js-sdk:** add family fields to UserResponse ([#1498](https://github.com/descope/descope-js/issues/1498)) ([7e814cd](https://github.com/descope/descope-js/commit/7e814cdba88fbb5926880d919658424915f0f05c)), closes [descope/node-sdk#793](https://github.com/descope/node-sdk/issues/793)

## [1.53.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.53.1...web-js-sdk-1.53.2) (2026-09-17)

### Dependency Updates

* `core-js-sdk` updated to version `2.73.0`

### Bug Fixes

* **web-component:** recover when a passkey prompt is never answered RELEASE ([#1491](https://github.com/descope/descope-js/issues/1491)) ([e2d2f57](https://github.com/descope/descope-js/commit/e2d2f57612d59be47807eb6f17e7c25330fc4aef)), closes [descope/etc#18538](https://github.com/descope/etc/issues/18538)

## [1.53.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.53.0...web-js-sdk-1.53.1) (2026-09-16)

### Dependency Updates

* `core-js-sdk` updated to version `2.72.0`
## [1.53.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.52.1...web-js-sdk-1.53.0) (2026-09-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.71.0`

### Features

* support saving and retrieving Descope Known Device (DKD) Token from local storage ([#1474](https://github.com/descope/descope-js/issues/1474)) ([0518830](https://github.com/descope/descope-js/commit/05188302782bc1686be93407154a2b2d0256d4c0)), closes [#1290](https://github.com/descope/descope-js/issues/1290) [#1290](https://github.com/descope/descope-js/issues/1290)

## [1.52.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.52.0...web-js-sdk-1.52.1) (2026-09-08)

### Dependency Updates

* `core-js-sdk` updated to version `2.70.1`
## [1.52.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.51.6...web-js-sdk-1.52.0) (2026-08-24)

### Dependency Updates

* `core-js-sdk` updated to version `2.70.0`

### Features

* **web-component:** opt-in send-session-token to expose session JWT claims to flows ([#1467](https://github.com/descope/descope-js/issues/1467)) RELEASE ([369d986](https://github.com/descope/descope-js/commit/369d986cbb895f268e924c9c782cf97b6d63e695))

## [1.51.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.51.5...web-js-sdk-1.51.6) (2026-08-17)

### Dependency Updates

* `core-js-sdk` updated to version `2.69.0`
## [1.51.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.51.4...web-js-sdk-1.51.5) (2026-08-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.68.0`
## [1.51.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.51.3...web-js-sdk-1.51.4) (2026-08-09)

### Dependency Updates

* `core-js-sdk` updated to version `2.67.1`

### Bug Fixes

* **web-js-sdk:** order flow nonce writes by embedded sequence ([#1452](https://github.com/descope/descope-js/issues/1452)) ([6f1956f](https://github.com/descope/descope-js/commit/6f1956fa6ba191c7a069d4292bad8abb39da45a5))

## [1.51.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.51.2...web-js-sdk-1.51.3) (2026-07-16)


### Bug Fixes

* **web-js-sdk:** keep DSLI try-refresh indicator in real localStorage under customStorage ([#1438](https://github.com/descope/descope-js/issues/1438)) RELEASE ([6caaf21](https://github.com/descope/descope-js/commit/6caaf212fa9da9bc90c89b140005a138655a4ae7)), closes [#1383](https://github.com/descope/descope-js/issues/1383)

## [1.51.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.51.1...web-js-sdk-1.51.2) (2026-07-12)

### Dependency Updates

* `core-js-sdk` updated to version `2.67.0`
## [1.51.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.51.0...web-js-sdk-1.51.1) (2026-06-28)

### Dependency Updates

* `core-js-sdk` updated to version `2.66.0`
## [1.51.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.50.6...web-js-sdk-1.51.0) (2026-06-25)

### Dependency Updates

* `core-js-sdk` updated to version `2.65.0`

### Features

* Added SSO Functions (left SAML for BC) ([#1425](https://github.com/descope/descope-js/issues/1425)) ([79d6363](https://github.com/descope/descope-js/commit/79d63636a44ea8f5d48c9de708b8d502ced83717))

## [1.50.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.50.5...web-js-sdk-1.50.6) (2026-06-22)

### Dependency Updates

* `core-js-sdk` updated to version `2.64.0`
## [1.50.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.50.4...web-js-sdk-1.50.5) (2026-06-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.63.0`
## [1.50.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.50.3...web-js-sdk-1.50.4) (2026-06-14)


### Bug Fixes

* **web-js-sdk:** bump js-cookie to 3.0.8 for CVE-2026-46625 RELEASE ([#1412](https://github.com/descope/descope-js/issues/1412)) ([adb86b9](https://github.com/descope/descope-js/commit/adb86b9f11b67884a9d5ff168ad32249b1522709))

## [1.50.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.50.2...web-js-sdk-1.50.3) (2026-06-09)

### Dependency Updates

* `core-js-sdk` updated to version `2.62.2`
## [1.50.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.50.1...web-js-sdk-1.50.2) (2026-06-07)

### Dependency Updates

* `core-js-sdk` updated to version `2.62.1`
## [1.50.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.50.0...web-js-sdk-1.50.1) (2026-05-26)


### Bug Fixes

* **web-js-sdk:** serialize concurrent flow.next calls ([#1392](https://github.com/descope/descope-js/issues/1392)) ([2fd9992](https://github.com/descope/descope-js/commit/2fd9992a28bb19ff73e1ee944c398f6c0866b9dc))

## [1.50.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.49.1...web-js-sdk-1.50.0) (2026-05-25)


### Features

* **widgets:** User profile multiple passkeys RELEASE ([#1386](https://github.com/descope/descope-js/issues/1386)) ([f798b20](https://github.com/descope/descope-js/commit/f798b20c52f6d9c3bb097b4948de15ddae9a0cd0))

## [1.49.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.49.0...web-js-sdk-1.49.1) (2026-05-25)

### Dependency Updates

* `core-js-sdk` updated to version `2.62.0`
## [1.49.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.48.4...web-js-sdk-1.49.0) (2026-05-24)


### Features

* **web-js-sdk:** skip tryRefresh when no login indicator in localStorage ([#1383](https://github.com/descope/descope-js/issues/1383)) RELEASE ([c5b6898](https://github.com/descope/descope-js/commit/c5b6898c1b6a1b260e023b5d08fb50a90df23d81))

## [1.48.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.48.3...web-js-sdk-1.48.4) (2026-05-14)


### Bug Fixes

* **web-js-sdk:** call afterRequest hook in OIDC loginWithRedirect before navigation ([#1385](https://github.com/descope/descope-js/issues/1385)) ([dcb983c](https://github.com/descope/descope-js/commit/dcb983cfd5a690da9a6e63644802a59d8ef850b0))

## [1.48.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.48.2...web-js-sdk-1.48.3) (2026-05-11)

### Dependency Updates

* `core-js-sdk` updated to version `2.61.0`
## [1.48.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.48.1...web-js-sdk-1.48.2) (2026-04-29)

### Dependency Updates

* `core-js-sdk` updated to version `2.60.0`
## [1.48.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.48.0...web-js-sdk-1.48.1) (2026-04-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.59.1`
## [1.48.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.47.2...web-js-sdk-1.48.0) (2026-04-20)

### Dependency Updates

* `core-js-sdk` updated to version `2.59.0`

### Features

* change flow api version to v2 ([#1323](https://github.com/descope/descope-js/issues/1323)) ([756096e](https://github.com/descope/descope-js/commit/756096ecff1678686a2ad77f02428fb1bcf49535))

## [1.47.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.47.1...web-js-sdk-1.47.2) (2026-04-20)

### Dependency Updates

* `core-js-sdk` updated to version `2.58.2`

### Bug Fixes

* **wc:** add wsfedIdpStateId URL param support for WS-Fed IDP flow RELEASE ([#1367](https://github.com/descope/descope-js/issues/1367)) ([b146bec](https://github.com/descope/descope-js/commit/b146bec3670ae33974331731929482e884d23c85)), closes [descope/etc#15054](https://github.com/descope/etc/issues/15054) [descope/descope#532](https://github.com/descope/descope/issues/532)

## [1.47.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.47.0...web-js-sdk-1.47.1) (2026-04-13)

### Dependency Updates

* `core-js-sdk` updated to version `2.58.1`
## [1.47.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.46.0...web-js-sdk-1.47.0) (2026-03-26)


### Features

* User activity tracking ([#1339](https://github.com/descope/descope-js/issues/1339)) RELEASE ([f8fff57](https://github.com/descope/descope-js/commit/f8fff57c57ebe3fea1a24e70289da51456acb9e5))

## [1.46.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.45.0...web-js-sdk-1.46.0) (2026-03-23)

### Dependency Updates

* `core-js-sdk` updated to version `2.58.0`

### Features

* Add support for server-configured refresh cookie names for web ([#1343](https://github.com/descope/descope-js/issues/1343)) ([ec33c70](https://github.com/descope/descope-js/commit/ec33c70cd005f64e543db5d7388a3100123adc26))

## [1.45.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.44.0...web-js-sdk-1.45.0) (2026-01-29)

### Dependency Updates

* `core-js-sdk` updated to version `2.57.0`

### Features

* User Profile Widget Tenant Selector RELEASE ([#1321](https://github.com/descope/descope-js/issues/1321)) ([d89cc29](https://github.com/descope/descope-js/commit/d89cc29b8fcec6d80f4758b4b18b177bceefb7bc))

## [1.44.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.43.1...web-js-sdk-1.44.0) (2026-01-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.56.2`

### Features

* add logs when wrong refresh/session token via cookie conf ([#1311](https://github.com/descope/descope-js/issues/1311)) ([e120c18](https://github.com/descope/descope-js/commit/e120c18497520bd53de59613bebfc1ac2e031e0f))


### Bug Fixes

* improve session invalidation ([#1303](https://github.com/descope/descope-js/issues/1303)) ([5d4cd88](https://github.com/descope/descope-js/commit/5d4cd88c9a437651059f37add673827843b5ea42))

## [1.43.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.43.0...web-js-sdk-1.43.1) (2026-01-04)

### Dependency Updates

* `core-js-sdk` updated to version `2.56.1`
## [1.43.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.42.1...web-js-sdk-1.43.0) (2026-01-01)

### Dependency Updates

* `core-js-sdk` updated to version `2.56.0`

### Features

* session inactivity improvement  ([#1300](https://github.com/descope/descope-js/issues/1300)) RELEASE ([eeeaec0](https://github.com/descope/descope-js/commit/eeeaec072d1a9dffcd9c87332e97b02ad1d4ca85))

## [1.42.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.42.0...web-js-sdk-1.42.1) (2025-12-30)

### Dependency Updates

* `core-js-sdk` updated to version `2.55.0`
## [1.42.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.41.0...web-js-sdk-1.42.0) (2025-12-24)

### Dependency Updates

* `core-js-sdk` updated to version `2.54.0`

### Features

* Angular SSR ([#1293](https://github.com/descope/descope-js/issues/1293)) RELEASE ([44a1856](https://github.com/descope/descope-js/commit/44a18560100a3c9fa494ea4c32e9fc8e4c6e67c0))
* support saving and retrieving Descope Trusted Device (DTD) Token from local storage ([#1290](https://github.com/descope/descope-js/issues/1290)) ([a784230](https://github.com/descope/descope-js/commit/a7842303b09aa49bfb2fa37ed1231d1cb1a9c5e3))

## [1.41.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.40.2...web-js-sdk-1.41.0) (2025-12-16)


### Features

* Disable explicit refresh calls when running in native flows ([#1284](https://github.com/descope/descope-js/issues/1284)) ([7043ce7](https://github.com/descope/descope-js/commit/7043ce717b21afc155610dfe42702f1614b61610))
* pass refresh to the middleware in next ([#1286](https://github.com/descope/descope-js/issues/1286)) RELEASE ([e0b89bc](https://github.com/descope/descope-js/commit/e0b89bc27407a5c25b5186f185893eb7779bc2b9))

## [1.40.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.40.1...web-js-sdk-1.40.2) (2025-12-04)


### Bug Fixes

* remove last cookie domain ([#1282](https://github.com/descope/descope-js/issues/1282)) RELEASE ([f53c121](https://github.com/descope/descope-js/commit/f53c121f2e8a425b6a42be9d3cd281847661c5a9))

## [1.40.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.40.0...web-js-sdk-1.40.1) (2025-12-03)

### Dependency Updates

* `core-js-sdk` updated to version `2.53.1`
## [1.40.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.39.1...web-js-sdk-1.40.0) (2025-12-02)


### Features

* Skip session handling when running in native flows RELEASE ([#1274](https://github.com/descope/descope-js/issues/1274)) ([53fe652](https://github.com/descope/descope-js/commit/53fe6521bfc57424b6017278b4111621f0f2467d))

## [1.39.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.39.0...web-js-sdk-1.39.1) (2025-12-01)

### Dependency Updates

* `core-js-sdk` updated to version `2.53.0`
## [1.39.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.38.3...web-js-sdk-1.39.0) (2025-11-18)


### Features

* Check with native bridge to decide if WebAuthn is supported RELEASE ([#1267](https://github.com/descope/descope-js/issues/1267)) ([7c229b7](https://github.com/descope/descope-js/commit/7c229b751f73ede77688dd9e6e7b6481fa06e4cd))

## [1.38.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.38.2...web-js-sdk-1.38.3) (2025-11-18)


### Features

* Added inbound app client SDK functionality ([#1266](https://github.com/descope/descope-js/issues/1266)) RELEASE ([6565751](https://github.com/descope/descope-js/commit/65657510719903c6618b9cadd1ec60133c7fbaf6))

## [1.38.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.38.1...web-js-sdk-1.38.2) (2025-11-09)

### Dependency Updates

* `core-js-sdk` updated to version `2.52.2`
## [1.38.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.38.0...web-js-sdk-1.38.1) (2025-11-06)

### Dependency Updates

* `core-js-sdk` updated to version `2.52.1`
## [1.38.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.37.2...web-js-sdk-1.38.0) (2025-10-23)

### Dependency Updates

* `core-js-sdk` updated to version `2.52.0`

### Features

* Add output to success event ([#1244](https://github.com/descope/descope-js/issues/1244)) RELEASE ([eae6357](https://github.com/descope/descope-js/commit/eae63570a342dc0919d5196fb79b4ffc035a2524))

## [1.37.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.37.1...web-js-sdk-1.37.2) (2025-10-22)

### Dependency Updates

* `core-js-sdk` updated to version `2.51.0`
## [1.37.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.37.0...web-js-sdk-1.37.1) (2025-10-16)

## [1.37.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.36.2...web-js-sdk-1.37.0) (2025-09-29)


### Features

* add custom cookie domain ([#1223](https://github.com/descope/descope-js/issues/1223)) RELEASE ([a3fd659](https://github.com/descope/descope-js/commit/a3fd6595c71ada954cce785962d814dde5cc4450))

## [1.36.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.36.1...web-js-sdk-1.36.2) (2025-09-28)

### Dependency Updates

* `core-js-sdk` updated to version `2.50.1`
## [1.36.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.36.0...web-js-sdk-1.36.1) (2025-09-14)


### Bug Fixes

* export createSdk also as a named export RELEASE ([#1210](https://github.com/descope/descope-js/issues/1210)) ([1c8d7c6](https://github.com/descope/descope-js/commit/1c8d7c69e1984cfcce6a1e13b9a10ae936bb397b))

## [1.36.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.35.1...web-js-sdk-1.36.0) (2025-09-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.50.0`

### Features

* Add JWTResponse#Claims globally ([#1199](https://github.com/descope/descope-js/issues/1199)) ([52c0dfd](https://github.com/descope/descope-js/commit/52c0dfdcc5bba2521bc8117c17b6983d46ba1843))

## [1.35.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.35.0...web-js-sdk-1.35.1) (2025-08-28)

### Dependency Updates

* `core-js-sdk` updated to version `2.49.0`
## [1.35.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.34.3...web-js-sdk-1.35.0) (2025-08-26)

### Dependency Updates

* `core-js-sdk` updated to version `2.48.0`

### Features

* try refresh API on init ([#1182](https://github.com/descope/descope-js/issues/1182)) RELEASE ([efd89fa](https://github.com/descope/descope-js/commit/efd89fa5c09f3b2b0299a7a8779c601fd3fa96d6)), closes [/#diff-b54ba820e510c7d454f01a60518f72e5733d0b0080845ca8876fec6f13747c41R64-R65](https://github.com/descope///issues/diff-b54ba820e510c7d454f01a60518f72e5733d0b0080845ca8876fec6f13747c41R64-R65) [/#diff-b54ba820e510c7d454f01a60518f72e5733d0b0080845ca8876fec6f13747c41R74-R82](https://github.com/descope///issues/diff-b54ba820e510c7d454f01a60518f72e5733d0b0080845ca8876fec6f13747c41R74-R82) [/#diff-ae711197d7d2a9a89b857b679df66e4ac741a0f52dac4da7e49240f7fc40d03fL21-R24](https://github.com/descope///issues/diff-ae711197d7d2a9a89b857b679df66e4ac741a0f52dac4da7e49240f7fc40d03fL21-R24) [/#diff-ae711197d7d2a9a89b857b679df66e4ac741a0f52dac4da7e49240f7fc40d03fR61](https://github.com/descope///issues/diff-ae711197d7d2a9a89b857b679df66e4ac741a0f52dac4da7e49240f7fc40d03fR61)

## [1.34.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.34.2...web-js-sdk-1.34.3) (2025-08-25)

### Dependency Updates

* `core-js-sdk` updated to version `2.47.0`
## [1.34.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.34.1...web-js-sdk-1.34.2) (2025-08-19)

### Dependency Updates

* `core-js-sdk` updated to version `2.46.2`
## [1.34.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.34.0...web-js-sdk-1.34.1) (2025-08-17)

### Dependency Updates

* `core-js-sdk` updated to version `2.46.1`
## [1.34.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.33.7...web-js-sdk-1.34.0) (2025-08-14)

### Dependency Updates

* `core-js-sdk` updated to version `2.46.0`

### Features

* add oidcResource parameter to SDK start options ([#1184](https://github.com/descope/descope-js/issues/1184)) ([4ef0fda](https://github.com/descope/descope-js/commit/4ef0fda693ea86b235d843dee6a261127d768c6f))

## [1.33.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.33.6...web-js-sdk-1.33.7) (2025-08-07)

### Dependency Updates

* `core-js-sdk` updated to version `2.45.0`
## [1.33.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.33.5...web-js-sdk-1.33.6) (2025-08-05)

### Dependency Updates

* `core-js-sdk` updated to version `2.44.5`
## [1.33.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.33.4...web-js-sdk-1.33.5) (2025-07-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.44.4`
## [1.33.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.33.3...web-js-sdk-1.33.4) (2025-06-11)

### Dependency Updates

* `core-js-sdk` updated to version `2.44.3`
## [1.33.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.33.2...web-js-sdk-1.33.3) (2025-06-11)

### Dependency Updates

* `core-js-sdk` updated to version `2.44.2`
## [1.33.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.33.1...web-js-sdk-1.33.2) (2025-05-22)

## [1.33.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.33.0...web-js-sdk-1.33.1) (2025-05-15)

### Dependency Updates

* `core-js-sdk` updated to version `2.44.1`
## [1.33.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.32.0...web-js-sdk-1.33.0) (2025-05-11)


### Features

* implement flow nonce header handling  ([#1112](https://github.com/descope/descope-js/issues/1112)) ([0dd892d](https://github.com/descope/descope-js/commit/0dd892dde09db2ac4b662f4e4611d88aa715b8d2))

## [1.32.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.31.4...web-js-sdk-1.32.0) (2025-04-29)

### Dependency Updates

* `core-js-sdk` updated to version `2.44.0`

### Features

* Add default project ID header to core ([#1103](https://github.com/descope/descope-js/issues/1103)) RELEASE ([f59033c](https://github.com/descope/descope-js/commit/f59033cbde29c52419e042bec1ff31be42869899))

## [1.31.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.31.3...web-js-sdk-1.31.4) (2025-04-29)

## [1.31.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.31.2...web-js-sdk-1.31.3) (2025-04-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.43.1`
## [1.31.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.31.1...web-js-sdk-1.31.2) (2025-04-15)

## [1.31.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.31.0...web-js-sdk-1.31.1) (2025-04-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.43.0`
## [1.31.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.30.0...web-js-sdk-1.31.0) (2025-04-09)

### Dependency Updates

* `core-js-sdk` updated to version `2.42.0`

### Features

* add support in outbound apps ([#1078](https://github.com/descope/descope-js/issues/1078)) ([35f9623](https://github.com/descope/descope-js/commit/35f96237e192e6c302dbccf8b8826c506baf7abf))

## [1.30.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.29.1...web-js-sdk-1.30.0) (2025-04-02)

### Dependency Updates

* `core-js-sdk` updated to version `2.41.0`

### Features

* pass external token ([#1067](https://github.com/descope/descope-js/issues/1067)) RELEASE ([2ce500f](https://github.com/descope/descope-js/commit/2ce500fa195df1a9d27bfaae4ba79bf046f27fb6))

## [1.29.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.29.0...web-js-sdk-1.29.1) (2025-03-30)


### Bug Fixes

* OIDC client ts ([#1072](https://github.com/descope/descope-js/issues/1072)) RELEASE ([00e39d9](https://github.com/descope/descope-js/commit/00e39d919979a315af510870e50218ca364e0ed6))

## [1.29.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.28.0...web-js-sdk-1.29.0) (2025-03-27)


### Features

* OIDC client ([#1055](https://github.com/descope/descope-js/issues/1055)) ([70a5c48](https://github.com/descope/descope-js/commit/70a5c48c184fb89ac825667e3a87da0362a6d531))

## [1.28.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.27.2...web-js-sdk-1.28.0) (2025-03-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.40.0`

### Features

* Add exchangeProviderToken API to onetap ([#1029](https://github.com/descope/descope-js/issues/1029)) ([c78ffe4](https://github.com/descope/descope-js/commit/c78ffe41fad786db8d457ad97c23fcd33a0700f9))


### Bug Fixes

* allow empty token on webauthn update ([#1059](https://github.com/descope/descope-js/issues/1059)) RELEASE ([34d6896](https://github.com/descope/descope-js/commit/34d689670dd63443113ea5f341b300cb5debe1fb))

## [1.27.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.27.1...web-js-sdk-1.27.2) (2025-03-19)

### Dependency Updates

* `core-js-sdk` updated to version `2.39.0`
## [1.27.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.27.0...web-js-sdk-1.27.1) (2025-03-17)


### Bug Fixes

* short timeout ([#1048](https://github.com/descope/descope-js/issues/1048)) RELEASE ([8759f11](https://github.com/descope/descope-js/commit/8759f110b4706c7a3e4fb2e56e6112f6eae97494))

## [1.27.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.26.2...web-js-sdk-1.27.0) (2025-03-13)


### Features

* Support noon secure cookie ([#1028](https://github.com/descope/descope-js/issues/1028)) RELEASE ([885786a](https://github.com/descope/descope-js/commit/885786ae96208bb96c7df18877674229b13f7cac))

## [1.26.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.26.1...web-js-sdk-1.26.2) (2025-03-06)

### Dependency Updates

* `core-js-sdk` updated to version `2.38.0`
## [1.26.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.26.0...web-js-sdk-1.26.1) (2025-03-04)

## [1.26.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.25.0...web-js-sdk-1.26.0) (2025-03-04)

### Dependency Updates

* `core-js-sdk` updated to version `2.37.0`

### Features

* http session cookie ([#1032](https://github.com/descope/descope-js/issues/1032)) ([0cd7ee3](https://github.com/descope/descope-js/commit/0cd7ee35b4559b6bfd6c446c0c5e2c99e00d8131))

## [1.25.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.24.1...web-js-sdk-1.25.0) (2025-02-24)

### Dependency Updates

* `core-js-sdk` updated to version `2.36.0`

### Features

* support cookie rename ([#1025](https://github.com/descope/descope-js/issues/1025)) RELEASE ([cc90806](https://github.com/descope/descope-js/commit/cc90806d8c97d1579d89921ee23c9bf846d11b5f))

## [1.24.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.24.0...web-js-sdk-1.24.1) (2025-02-20)

### Dependency Updates

* `core-js-sdk` updated to version `2.35.0`
## [1.24.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.10...web-js-sdk-1.24.0) (2025-02-11)


### Features

* **web-js-sdk/withPersistTokens:** allow customizing SameSite RELEASE ([#1015](https://github.com/descope/descope-js/issues/1015)) ([d5262f7](https://github.com/descope/descope-js/commit/d5262f7cd42d6c042d4aa87c34ac1c71bb3c7bde))

## [1.23.10](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.9...web-js-sdk-1.23.10) (2025-02-11)

### Dependency Updates

* `core-js-sdk` updated to version `2.34.0`
## [1.23.9](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.8...web-js-sdk-1.23.9) (2025-02-11)

### Dependency Updates

* `core-js-sdk` updated to version `2.33.6`
## [1.23.8](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.7...web-js-sdk-1.23.8) (2025-02-02)

### Dependency Updates

* `core-js-sdk` updated to version `2.33.5`
## [1.23.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.6...web-js-sdk-1.23.7) (2025-02-02)

### Dependency Updates

* `core-js-sdk` updated to version `2.33.4`
## [1.23.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.5...web-js-sdk-1.23.6) (2025-02-01)

### Dependency Updates

* `core-js-sdk` updated to version `2.33.3`
## [1.23.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.4...web-js-sdk-1.23.5) (2025-02-01)

### Dependency Updates

* `core-js-sdk` updated to version `2.33.2`
## [1.23.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.3...web-js-sdk-1.23.4) (2025-02-01)

### Dependency Updates

* `core-js-sdk` updated to version `2.33.1`
## [1.23.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.2...web-js-sdk-1.23.3) (2025-01-31)


### Bug Fixes

* **deps:** update dependency tslib to v2.8.1 ([#912](https://github.com/descope/descope-js/issues/912)) ([e49bd4b](https://github.com/descope/descope-js/commit/e49bd4b4668e3139b1d8a059858df36831782500))

## [1.23.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.1...web-js-sdk-1.23.2) (2025-01-31)


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.11.6 ([#905](https://github.com/descope/descope-js/issues/905)) ([b2f4a54](https://github.com/descope/descope-js/commit/b2f4a54912493c342b1a6f544a790794484456d2))

## [1.23.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.23.0...web-js-sdk-1.23.1) (2024-12-22)


### Bug Fixes

* support react-19 ([#860](https://github.com/descope/descope-js/issues/860)) RELEASE ([efd6833](https://github.com/descope/descope-js/commit/efd6833dfefc854b7f461606084234603f2444e0))

## [1.23.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.22.0...web-js-sdk-1.23.0) (2024-12-18)


### Features

* Support for isDismissed from FedCM ([#862](https://github.com/descope/descope-js/issues/862)) ([27e977c](https://github.com/descope/descope-js/commit/27e977c536da4d4f966bdf4989bdef8066438060))

## [1.22.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.21.0...web-js-sdk-1.22.0) (2024-12-08)

### Dependency Updates

* `core-js-sdk` updated to version `2.33.0`

### Features

* Add thirdPartyAppStateId and scopes parameters for third party application ([#856](https://github.com/descope/descope-js/issues/856)) ([fa95d30](https://github.com/descope/descope-js/commit/fa95d30810599cf4a198b09b96b36b7e4c284464))

## [1.21.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.20.2...web-js-sdk-1.21.0) (2024-12-04)

### Dependency Updates

* `core-js-sdk` updated to version `2.32.0`

### Features

* Css vars ([#853](https://github.com/descope/descope-js/issues/853)) ([a49be2b](https://github.com/descope/descope-js/commit/a49be2b67b7eb8e3535647a94960f59396c70a0b))

## [1.20.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.20.1...web-js-sdk-1.20.2) (2024-11-16)

### Dependency Updates

* `core-js-sdk` updated to version `2.31.0`
## [1.20.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.20.0...web-js-sdk-1.20.1) (2024-11-14)

### Dependency Updates

* `core-js-sdk` updated to version `2.30.1`
## [1.20.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.19.2...web-js-sdk-1.20.0) (2024-11-13)

### Dependency Updates

* `core-js-sdk` updated to version `2.30.0`

### Features

* Logout previous sessions RELEASE ([#846](https://github.com/descope/descope-js/issues/846)) ([193b640](https://github.com/descope/descope-js/commit/193b640bb81b157d172ca4e58d32f742e97009fe))

## [1.19.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.19.1...web-js-sdk-1.19.2) (2024-10-29)

### Dependency Updates

* `core-js-sdk` updated to version `2.29.1`
## [1.19.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.19.0...web-js-sdk-1.19.1) (2024-10-26)

### Dependency Updates

* `core-js-sdk` updated to version `2.29.0`
## [1.19.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.18.0...web-js-sdk-1.19.0) (2024-10-22)

### Dependency Updates

* `core-js-sdk` updated to version `2.28.0`

### Features

* Add a new native action and state ([#815](https://github.com/descope/descope-js/issues/815)) RELEASE ([575774c](https://github.com/descope/descope-js/commit/575774c74ac47a193edc30668f9e95c7f2049829))

## [1.18.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.17.0...web-js-sdk-1.18.0) (2024-10-14)

### Dependency Updates

* `core-js-sdk` updated to version `2.27.0`

### Features

* add sdk session id ([#814](https://github.com/descope/descope-js/issues/814)) ([9f8f5a6](https://github.com/descope/descope-js/commit/9f8f5a6a79f978919a0019991640bd69e06365f8))

## [1.17.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.16.6...web-js-sdk-1.17.0) (2024-09-29)

### Dependency Updates

* `core-js-sdk` updated to version `2.26.0`

### Features

* Add passkeyOptions to all webauthn start calls ([#807](https://github.com/descope/descope-js/issues/807)) RELEASE ([a8e0909](https://github.com/descope/descope-js/commit/a8e09094f8afdb016f437a3bc3bb6c6586330840))

## [1.16.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.16.5...web-js-sdk-1.16.6) (2024-09-17)

### Dependency Updates

* `core-js-sdk` updated to version `2.25.1`
## [1.16.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.16.4...web-js-sdk-1.16.5) (2024-09-11)

### Dependency Updates

* `core-js-sdk` updated to version `2.25.0`
## [1.16.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.16.3...web-js-sdk-1.16.4) (2024-09-03)

### Dependency Updates

* `core-js-sdk` updated to version `2.24.4`

### Bug Fixes

* upgrade jwt decode to 4.0.0. ([#789](https://github.com/descope/descope-js/issues/789)) RELEASE ([19e2cfd](https://github.com/descope/descope-js/commit/19e2cfde2fd061110fec8918e211f89909553f8a))

## [1.16.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.16.2...web-js-sdk-1.16.3) (2024-08-20)

### Dependency Updates

* `core-js-sdk` updated to version `2.24.3`
## [1.16.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.16.1...web-js-sdk-1.16.2) (2024-08-14)

### Dependency Updates

* `core-js-sdk` updated to version `2.24.2`
## [1.16.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.16.0...web-js-sdk-1.16.1) (2024-08-07)

### Dependency Updates

* `core-js-sdk` updated to version `2.24.1`

### Bug Fixes

* Issue6274 RELEASE ([#774](https://github.com/descope/descope-js/issues/774)) ([1c4b646](https://github.com/descope/descope-js/commit/1c4b64687da48d62339ccb78c2e8fde04e46e8b5))

## [1.16.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.9...web-js-sdk-1.16.0) (2024-07-25)

### Dependency Updates

* `core-js-sdk` updated to version `2.24.0`

### Features

* OIDC error redirect URI ([#748](https://github.com/descope/descope-js/issues/748)) ([d1701fa](https://github.com/descope/descope-js/commit/d1701fa348d2de88891f13a5aea66115575d773f))

## [1.15.9](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.8...web-js-sdk-1.15.9) (2024-07-23)

### Dependency Updates

* `core-js-sdk` updated to version `2.23.5`

### Bug Fixes

* Vue sdk RELEASE ([#749](https://github.com/descope/descope-js/issues/749)) ([a487b5e](https://github.com/descope/descope-js/commit/a487b5e378d679a71622c79eead6249e0b550f40))

## [1.15.8](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.7...web-js-sdk-1.15.8) (2024-07-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.23.4`
## [1.15.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.6...web-js-sdk-1.15.7) (2024-07-19)

### Dependency Updates

* `core-js-sdk` updated to version `2.23.3`
## [1.15.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.5...web-js-sdk-1.15.6) (2024-07-17)

## [1.15.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.4...web-js-sdk-1.15.5) (2024-07-15)


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.9 ([#721](https://github.com/descope/descope-js/issues/721)) ([cce7387](https://github.com/descope/descope-js/commit/cce73876b8441a8e60c8395b779f32a6e1f7b329))

## [1.15.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.3...web-js-sdk-1.15.4) (2024-07-11)

## [1.15.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.2...web-js-sdk-1.15.3) (2024-07-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.23.2`
## [1.15.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.1...web-js-sdk-1.15.2) (2024-07-08)


### Bug Fixes

* remove console-warn ([#683](https://github.com/descope/descope-js/issues/683)) RELEASE ([177c16b](https://github.com/descope/descope-js/commit/177c16b190a4131f5551d642b00b87ae33318d02))

## [1.15.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.15.0...web-js-sdk-1.15.1) (2024-07-05)

### Dependency Updates

* `core-js-sdk` updated to version `2.23.1`
## [1.15.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.14.3...web-js-sdk-1.15.0) (2024-07-05)

### Dependency Updates

* `core-js-sdk` updated to version `2.23.0`

### Features

* add oidc prompt parameter RELEASE ([#676](https://github.com/descope/descope-js/issues/676)) ([b5f7bcf](https://github.com/descope/descope-js/commit/b5f7bcf30e1ed203821cd53ddfe7d7eb1c97f326))

## [1.14.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.14.2...web-js-sdk-1.14.3) (2024-07-05)

### Dependency Updates

* `core-js-sdk` updated to version `2.22.1`
## [1.14.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.14.1...web-js-sdk-1.14.2) (2024-07-04)

### Dependency Updates

* `core-js-sdk` updated to version `2.22.0`
## [1.14.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.14.0...web-js-sdk-1.14.1) (2024-07-03)


### Bug Fixes

* Remove FP warn log on SSR ([#674](https://github.com/descope/descope-js/issues/674)) RELEASE ([64ab055](https://github.com/descope/descope-js/commit/64ab0554708fbd1e12b483933a3e3ca8fd11be45))

## [1.14.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.10...web-js-sdk-1.14.0) (2024-07-03)

### Dependency Updates

* `core-js-sdk` updated to version `2.21.0`

### Features

* Allow to keep last auth login ID after logout RELEASE ([#671](https://github.com/descope/descope-js/issues/671)) ([6d0bb6e](https://github.com/descope/descope-js/commit/6d0bb6eb5500f05ad759b7229244b64c9a811e87))

## [1.13.10](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.9...web-js-sdk-1.13.10) (2024-07-01)

### Dependency Updates

* `core-js-sdk` updated to version `2.20.6`

### Bug Fixes

* add json content to flow api ([#659](https://github.com/descope/descope-js/issues/659)) ([79d35f0](https://github.com/descope/descope-js/commit/79d35f0b87c225e43d86694decf2ae1fc32e5ae8))

## [1.13.9](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.8...web-js-sdk-1.13.9) (2024-06-30)


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.8 ([#663](https://github.com/descope/descope-js/issues/663)) ([8eda214](https://github.com/descope/descope-js/commit/8eda214bf4fe07395740211c9b4a22481d0158f4))

## [1.13.8](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.7...web-js-sdk-1.13.8) (2024-06-30)

### Dependency Updates

* `core-js-sdk` updated to version `2.20.5`
## [1.13.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.6...web-js-sdk-1.13.7) (2024-06-28)

### Dependency Updates

* `core-js-sdk` updated to version `2.20.4`
## [1.13.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.5...web-js-sdk-1.13.6) (2024-06-27)

### Dependency Updates

* `core-js-sdk` updated to version `2.20.3`
## [1.13.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.4...web-js-sdk-1.13.5) (2024-06-26)

### Dependency Updates

* `core-js-sdk` updated to version `2.20.2`
## [1.13.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.3...web-js-sdk-1.13.4) (2024-06-26)

### Dependency Updates

* `core-js-sdk` updated to version `2.20.1`
## [1.13.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.2...web-js-sdk-1.13.3) (2024-06-25)


### Bug Fixes

* **deps:** update dependency tslib to v2.6.3 ([#651](https://github.com/descope/descope-js/issues/651)) ([a9e328c](https://github.com/descope/descope-js/commit/a9e328c78b450f3799fcc03652eaca3011efa0df))

## [1.13.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.1...web-js-sdk-1.13.2) (2024-06-24)


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.7 ([#646](https://github.com/descope/descope-js/issues/646)) ([383f25b](https://github.com/descope/descope-js/commit/383f25b15fa9871442867982399ca332a66090b3))

## [1.13.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.13.0...web-js-sdk-1.13.1) (2024-06-22)

## [1.13.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.12.2...web-js-sdk-1.13.0) (2024-06-19)

### Dependency Updates

* `core-js-sdk` updated to version `2.20.0`

### Features

* Support implicit grant type for native ([#635](https://github.com/descope/descope-js/issues/635)) ([3a64bde](https://github.com/descope/descope-js/commit/3a64bdefc1c6384dc6999cf0079b2a2097b0c4db))

## [1.12.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.12.1...web-js-sdk-1.12.2) (2024-06-19)

### Dependency Updates

* `core-js-sdk` updated to version `2.19.2`
## [1.12.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.12.0...web-js-sdk-1.12.1) (2024-06-18)

### Dependency Updates

* `core-js-sdk` updated to version `2.19.1`
## [1.12.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.16...web-js-sdk-1.12.0) (2024-06-17)


### Features

* FedCM launch ([#623](https://github.com/descope/descope-js/issues/623)) ([1bf04fa](https://github.com/descope/descope-js/commit/1bf04fadfc89fc7e5580be36b929d524dc7403a0))

## [1.11.16](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.15...web-js-sdk-1.11.16) (2024-06-16)

### Dependency Updates

* `core-js-sdk` updated to version `2.19.0`
## [1.11.15](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.14...web-js-sdk-1.11.15) (2024-06-12)

## [1.11.14](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.13...web-js-sdk-1.11.14) (2024-06-10)


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.6 ([#624](https://github.com/descope/descope-js/issues/624)) ([5806855](https://github.com/descope/descope-js/commit/5806855e9a7eff8dcd048e7450d3249fd04a8ec3))

## [1.11.13](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.12...web-js-sdk-1.11.13) (2024-06-05)

### Dependency Updates

* `core-js-sdk` updated to version `2.18.2`
## [1.11.12](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.11...web-js-sdk-1.11.12) (2024-05-31)

### Dependency Updates

* `core-js-sdk` updated to version `2.18.1`
## [1.11.11](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.10...web-js-sdk-1.11.11) (2024-05-30)

### Dependency Updates

* `core-js-sdk` updated to version `2.18.0`
## [1.11.10](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.9...web-js-sdk-1.11.10) (2024-05-30)


### Bug Fixes

* fix jwt decode on auto-refresh ([#611](https://github.com/descope/descope-js/issues/611)) ([d18756d](https://github.com/descope/descope-js/commit/d18756d5ad3eec33f1aaf97de61e6601ccab73ac))
* make auto refresh to not use the request refresh ([#607](https://github.com/descope/descope-js/issues/607)) RELEASE ([5e97ca2](https://github.com/descope/descope-js/commit/5e97ca22e5e80e4f8c86a04b9bfbfb111aedefc6))

## [1.11.9](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.8...web-js-sdk-1.11.9) (2024-05-29)

### Dependency Updates

* `core-js-sdk` updated to version `2.17.4`
## [1.11.8](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.7...web-js-sdk-1.11.8) (2024-05-28)

### Dependency Updates

* `core-js-sdk` updated to version `2.17.3`

### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.5 ([#603](https://github.com/descope/descope-js/issues/603)) ([9918264](https://github.com/descope/descope-js/commit/9918264b9b70528b4a222b909a2455c2adf6f267))

## [1.11.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.6...web-js-sdk-1.11.7) (2024-05-28)

## [1.11.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.5...web-js-sdk-1.11.6) (2024-05-25)

### Dependency Updates

* `core-js-sdk` updated to version `2.17.2`
## [1.11.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.4...web-js-sdk-1.11.5) (2024-05-23)

## [1.11.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.3...web-js-sdk-1.11.4) (2024-05-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.17.1`
## [1.11.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.2...web-js-sdk-1.11.3) (2024-05-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.17.0`
## [1.11.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.1...web-js-sdk-1.11.2) (2024-05-20)

### Dependency Updates

* `core-js-sdk` updated to version `2.16.0`
## [1.11.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.11.0...web-js-sdk-1.11.1) (2024-05-18)

### Dependency Updates

* `core-js-sdk` updated to version `2.15.1`
## [1.11.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.49...web-js-sdk-1.11.0) (2024-05-16)

### Dependency Updates

* `core-js-sdk` updated to version `2.15.0`

### Features

* Transform resp hook ([#581](https://github.com/descope/descope-js/issues/581)) RELEASE ([2bf1289](https://github.com/descope/descope-js/commit/2bf12891bc4130d31fd9f60ce15772adc20ca39f))

## [1.10.49](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.48...web-js-sdk-1.10.49) (2024-05-15)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.10`

### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.4 ([#577](https://github.com/descope/descope-js/issues/577)) ([ea83d21](https://github.com/descope/descope-js/commit/ea83d215fc0d943dcaf37cc1f9737edc531043e7))

## [1.10.48](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.47...web-js-sdk-1.10.48) (2024-05-12)


### Bug Fixes

* wrap visibility change in condition ([#561](https://github.com/descope/descope-js/issues/561)) RELEASE ([b40ff22](https://github.com/descope/descope-js/commit/b40ff22045b087ea75fad48c41f93a5ecf3427f8))

## [1.10.47](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.46...web-js-sdk-1.10.47) (2024-05-12)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.9`
## [1.10.46](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.45...web-js-sdk-1.10.46) (2024-05-11)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.8`
## [1.10.45](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.44...web-js-sdk-1.10.45) (2024-05-07)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.7`
## [1.10.44](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.43...web-js-sdk-1.10.44) (2024-05-02)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.6`
## [1.10.43](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.42...web-js-sdk-1.10.43) (2024-05-02)

## [1.10.42](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.41...web-js-sdk-1.10.42) (2024-04-30)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.5`
## [1.10.41](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.40...web-js-sdk-1.10.41) (2024-04-28)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.4`
## [1.10.40](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.39...web-js-sdk-1.10.40) (2024-04-27)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.3`
## [1.10.39](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.38...web-js-sdk-1.10.39) (2024-04-27)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.2`
## [1.10.38](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.37...web-js-sdk-1.10.38) (2024-04-27)

## [1.10.37](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.36...web-js-sdk-1.10.37) (2024-04-24)


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.3 ([#540](https://github.com/descope/descope-js/issues/540)) ([8794275](https://github.com/descope/descope-js/commit/879427532fdc57111fbd519a9c9c346d2cb36a54))

## [1.10.36](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.35...web-js-sdk-1.10.36) (2024-04-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.1`
## [1.10.35](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.34...web-js-sdk-1.10.35) (2024-04-18)


### Bug Fixes

* User profile ([#526](https://github.com/descope/descope-js/issues/526)) ([d9ecd41](https://github.com/descope/descope-js/commit/d9ecd41bb1e96f142d33e5f127964851fe5b1fe7))

## [1.10.34](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.33...web-js-sdk-1.10.34) (2024-04-15)

### Dependency Updates

* `core-js-sdk` updated to version `2.14.0`
## [1.10.33](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.32...web-js-sdk-1.10.33) (2024-04-12)

### Dependency Updates

* `core-js-sdk` updated to version `2.13.0`
## [1.10.32](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.31...web-js-sdk-1.10.32) (2024-04-11)

### Dependency Updates

* `core-js-sdk` updated to version `2.12.2`
## [1.10.31](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.30...web-js-sdk-1.10.31) (2024-04-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.12.1`

### Bug Fixes

* do not clear tokens for management api RELEASE ([#503](https://github.com/descope/descope-js/issues/503)) ([e615427](https://github.com/descope/descope-js/commit/e615427031e7ddd02d9507fb941f11ec83cb5616))

## [1.10.30](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.29...web-js-sdk-1.10.30) (2024-04-09)

## [1.10.29](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.28...web-js-sdk-1.10.29) (2024-04-08)

## [1.10.28](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.27...web-js-sdk-1.10.28) (2024-04-05)

## [1.10.27](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.26...web-js-sdk-1.10.27) (2024-04-04)


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.2 ([#488](https://github.com/descope/descope-js/issues/488)) ([d865eff](https://github.com/descope/descope-js/commit/d865efff3e8c85e81205a2ccb0f46b25112b263b))

## [1.10.26](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.25...web-js-sdk-1.10.26) (2024-04-02)

### Dependency Updates

* `core-js-sdk` updated to version `2.12.0`
## [1.10.25](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.24...web-js-sdk-1.10.25) (2024-04-02)

## [1.10.24](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.23...web-js-sdk-1.10.24) (2024-03-28)

## [1.10.23](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.22...web-js-sdk-1.10.23) (2024-03-27)


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.1 ([#475](https://github.com/descope/descope-js/issues/475)) ([1b0c6f0](https://github.com/descope/descope-js/commit/1b0c6f09f4b255e08c585cc85e5ec18b98c0fe25))

## [1.10.22](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.21...web-js-sdk-1.10.22) (2024-03-24)

## [1.10.21](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.20...web-js-sdk-1.10.21) (2024-03-24)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.15`
## [1.10.20](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.19...web-js-sdk-1.10.20) (2024-03-23)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.14`
## [1.10.19](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.18...web-js-sdk-1.10.19) (2024-03-23)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.13`
## [1.10.18](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.17...web-js-sdk-1.10.18) (2024-03-23)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.12`
## [1.10.17](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.16...web-js-sdk-1.10.17) (2024-03-23)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.11`
## [1.10.16](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.15...web-js-sdk-1.10.16) (2024-03-23)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.10`
## [1.10.15](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.14...web-js-sdk-1.10.15) (2024-03-22)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.9`
## [1.10.14](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.13...web-js-sdk-1.10.14) (2024-03-22)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.8`
## [1.10.13](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.12...web-js-sdk-1.10.13) (2024-03-22)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.7`
## [1.10.12](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.11...web-js-sdk-1.10.12) (2024-03-21)

## [1.10.11](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.10...web-js-sdk-1.10.11) (2024-03-20)

## [1.10.10](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.9...web-js-sdk-1.10.10) (2024-03-19)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.6`
## [1.10.9](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.8...web-js-sdk-1.10.9) (2024-03-19)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.5`

### Bug Fixes

* polyfil lodash get ([#439](https://github.com/descope/descope-js/issues/439)) RELEASE ([007734f](https://github.com/descope/descope-js/commit/007734f949f23bb48bf0a3bd427a07eafee88c23))

## [1.10.8](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.7...web-js-sdk-1.10.8) (2024-03-19)


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.9.0 ([#438](https://github.com/descope/descope-js/issues/438)) ([c6c51ba](https://github.com/descope/descope-js/commit/c6c51bafb3b55c903fb5ad24588fc05c3b5a2b77))

## [1.10.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.6...web-js-sdk-1.10.7) (2024-03-19)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.4`
## [1.10.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.5...web-js-sdk-1.10.6) (2024-03-18)

## [1.10.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.4...web-js-sdk-1.10.5) (2024-03-11)

## [1.10.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.3...web-js-sdk-1.10.4) (2024-03-05)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.3`
## [1.10.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.2...web-js-sdk-1.10.3) (2024-03-05)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.2`
## [1.10.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.1...web-js-sdk-1.10.2) (2024-03-04)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.1`
## [1.10.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.10.0...web-js-sdk-1.10.1) (2024-02-25)

### Dependency Updates

* `core-js-sdk` updated to version `2.11.0`
## [1.10.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.9.5...web-js-sdk-1.10.0) (2024-02-07)

### Dependency Updates

* `core-js-sdk` updated to version `2.10.0`

### Features

* OneTap support ([#376](https://github.com/descope/descope-js/issues/376)) ([343fb04](https://github.com/descope/descope-js/commit/343fb04c35904d24cfa855b55048dd3bef212edc))

## [1.9.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.9.4...web-js-sdk-1.9.5) (2024-02-04)

### Dependency Updates

* `core-js-sdk` updated to version `2.9.1`
## [1.9.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.9.3...web-js-sdk-1.9.4) (2024-01-29)

### Dependency Updates

* `core-js-sdk` updated to version `2.9.0`
## [1.9.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.9.2...web-js-sdk-1.9.3) (2024-01-29)


### Bug Fixes

* DS cookie domain RELEASE ([#353](https://github.com/descope/descope-js/issues/353)) ([d45d663](https://github.com/descope/descope-js/commit/d45d66329de017b06cb0495ef5855e76ca1a9fd9))

## [1.9.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.9.1...web-js-sdk-1.9.2) (2024-01-25)

### Dependency Updates

* `core-js-sdk` updated to version `2.8.2`
## [1.9.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.9.0...web-js-sdk-1.9.1) (2024-01-25)

### Dependency Updates

* `core-js-sdk` updated to version `2.8.1`
## [1.9.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.8.5...web-js-sdk-1.9.0) (2024-01-10)

### Dependency Updates

* `core-js-sdk` updated to version `2.8.0`

### Features

* support oidc login hint ([#349](https://github.com/descope/descope-js/issues/349)) ([c3d53b7](https://github.com/descope/descope-js/commit/c3d53b7208db916478e9ac71a57180ea210224cc))

## [1.8.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.8.4...web-js-sdk-1.8.5) (2024-01-08)

### Dependency Updates

* `core-js-sdk` updated to version `2.7.0`
## [1.8.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.8.3...web-js-sdk-1.8.4) (2023-12-31)

### Dependency Updates

* `core-js-sdk` updated to version `2.6.0`
## [1.8.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.8.2...web-js-sdk-1.8.3) (2023-12-27)

### Dependency Updates

* `core-js-sdk` updated to version `2.5.1`
## [1.8.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.8.1...web-js-sdk-1.8.2) (2023-12-27)

### Dependency Updates

* `core-js-sdk` updated to version `2.5.0`
## [1.8.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.8.0...web-js-sdk-1.8.1) (2023-12-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.4.0`

### Bug Fixes

* Redirect url ([#299](https://github.com/descope/descope-js/issues/299)) ([e1ea11e](https://github.com/descope/descope-js/commit/e1ea11ead5ffe85f8c8cf5d2d1db704a2a5c26f9))

## [1.8.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.7.2...web-js-sdk-1.8.0) (2023-12-09)

### Dependency Updates

* `core-js-sdk` updated to version `2.3.0`

### Features

* add form and client custom flow inputs override ([#329](https://github.com/descope/descope-js/issues/329)) ([0d31a8d](https://github.com/descope/descope-js/commit/0d31a8dbd0e8e889e387fbc07246368f0cb6754d))

## [1.7.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.7.1...web-js-sdk-1.7.2) (2023-12-04)

### Dependency Updates

* `core-js-sdk` updated to version `2.2.0`
## [1.7.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.7.0...web-js-sdk-1.7.1) (2023-11-30)


### Bug Fixes

* added tslib as a dep to web-js RELEASE ([#324](https://github.com/descope/descope-js/issues/324)) ([246242f](https://github.com/descope/descope-js/commit/246242ffce9626af4129678bb6221baa58366c43))

## [1.7.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.6.7...web-js-sdk-1.7.0) (2023-11-21)

### Dependency Updates

* `core-js-sdk` updated to version `2.1.0`

### Features

* WC now initializes fingerprint according to config ([#301](https://github.com/descope/descope-js/issues/301)) ([cc5d01d](https://github.com/descope/descope-js/commit/cc5d01d1087d0a1523cb3bcb6b9e4887fdf07765))

## [1.6.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.6.6...web-js-sdk-1.6.7) (2023-11-12)

### Dependency Updates

* `core-js-sdk` updated to version `2.0.0`
### [1.6.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.6.5...web-js-sdk-1.6.6) (2023-11-01)

### Dependency Updates

* `core-js-sdk` updated to version `1.10.1`
### [1.6.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.6.4...web-js-sdk-1.6.5) (2023-10-26)

### Dependency Updates

* `core-js-sdk` updated to version `1.10.0`
### [1.6.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.6.3...web-js-sdk-1.6.4) (2023-10-16)

### Dependency Updates

* `core-js-sdk` updated to version `1.9.3`
### [1.6.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.6.2...web-js-sdk-1.6.3) (2023-10-03)


### Bug Fixes

* large session expiration consideration  ([#287](https://github.com/descope/descope-js/issues/287)) ([022e0a0](https://github.com/descope/descope-js/commit/022e0a09945b95b3bee5d87abbb3c049e2975c41))

### [1.6.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.6.1...web-js-sdk-1.6.2) (2023-09-08)

### Dependency Updates

* `core-js-sdk` updated to version `1.9.2`
### [1.6.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.6.0...web-js-sdk-1.6.1) (2023-09-08)

### Dependency Updates

* `core-js-sdk` updated to version `1.9.1`
## [1.6.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.5.0...web-js-sdk-1.6.0) (2023-09-07)

### Dependency Updates

* `core-js-sdk` updated to version `1.9.0`

### Features

* Support sso-apps and saml-idp ([#260](https://github.com/descope/descope-js/issues/260)) ([881b32e](https://github.com/descope/descope-js/commit/881b32ef309ee902f89dcf4765af119377d643eb))

## [1.5.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.4.3...web-js-sdk-1.5.0) (2023-09-06)

### Dependency Updates

* `core-js-sdk` updated to version `1.8.0`

### Features

* add preview and storage prefix ([#265](https://github.com/descope/descope-js/issues/265)) ([22ad036](https://github.com/descope/descope-js/commit/22ad03641ab705877b5e0900204a02e71b44e82c))

### [1.4.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.4.2...web-js-sdk-1.4.3) (2023-09-01)

### Dependency Updates

* `core-js-sdk` updated to version `1.7.3`
### [1.4.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.4.1...web-js-sdk-1.4.2) (2023-09-01)

### Dependency Updates

* `core-js-sdk` updated to version `1.7.2`
### [1.4.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.4.0...web-js-sdk-1.4.1) (2023-09-01)

### Dependency Updates

* `core-js-sdk` updated to version `1.7.1`
## [1.4.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.14...web-js-sdk-1.4.0) (2023-08-29)

### Dependency Updates

* `core-js-sdk` updated to version `1.7.0`

### Features

* separate redirect url and location ([#252](https://github.com/descope/descope-js/issues/252)) ([0ff3c81](https://github.com/descope/descope-js/commit/0ff3c813c9622cf3cc00cfa13c555a8e36238be7))

### [1.3.14](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.13...web-js-sdk-1.3.14) (2023-08-24)

### Dependency Updates

* `core-js-sdk` updated to version `1.6.5`
### [1.3.13](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.12...web-js-sdk-1.3.13) (2023-08-21)

### Dependency Updates

* `core-js-sdk` updated to version `1.6.4`
### [1.3.12](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.11...web-js-sdk-1.3.12) (2023-08-18)

### Dependency Updates

* `core-js-sdk` updated to version `1.6.3`
### [1.3.11](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.10...web-js-sdk-1.3.11) (2023-08-18)

### Dependency Updates

* `core-js-sdk` updated to version `1.6.2`
### [1.3.10](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.9...web-js-sdk-1.3.10) (2023-08-17)

### Dependency Updates

* `core-js-sdk` updated to version `1.6.1`
### [1.3.9](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.8...web-js-sdk-1.3.9) (2023-08-14)

### Dependency Updates

* `core-js-sdk` updated to version `1.6.0`
### [1.3.8](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.7...web-js-sdk-1.3.8) (2023-08-08)

### Dependency Updates

* `core-js-sdk` updated to version `1.5.0`

### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.8.4 ([#209](https://github.com/descope/descope-js/issues/209)) ([9478551](https://github.com/descope/descope-js/commit/94785519c84d45420cd7c632c93539e5fa31fca2))
* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.8.5 ([#218](https://github.com/descope/descope-js/issues/218)) ([9a45354](https://github.com/descope/descope-js/commit/9a45354e0dc256c5438ff3c09b5a6ecc2155e929))

### [1.3.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.6...web-js-sdk-1.3.7) (2023-07-10)

### Dependency Updates

* `core-js-sdk` updated to version `1.4.6`

### Bug Fixes

* handle refresh on visibility change ([#198](https://github.com/descope/descope-js/issues/198)) ([257187b](https://github.com/descope/descope-js/commit/257187bd4f05dc899489f8eba70c06f12ca24706))

## [1.3.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.5...web-js-sdk-1.3.6) (2023-07-10)

### Dependency Updates

* `core-js-sdk` updated to version `1.4.5`
## [1.3.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.4...web-js-sdk-1.3.5) (2023-07-07)

### Dependency Updates

* `core-js-sdk` updated to version `1.4.4`
## [1.3.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.3...web-js-sdk-1.3.4) (2023-06-30)

### Dependency Updates

* `core-js-sdk` updated to version `1.4.3`
## [1.3.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.2...web-js-sdk-1.3.3) (2023-06-27)


### Bug Fixes

* Fix umd build ([#186](https://github.com/descope/descope-js/issues/186)) RELEASE ([1f6ee56](https://github.com/descope/descope-js/commit/1f6ee561a04a1569488a505aa7a277e894cf3441))

## [1.3.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.1...web-js-sdk-1.3.2) (2023-06-24)

### Dependency Updates

* `core-js-sdk` updated to version `1.4.2`
## [1.3.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.3.0...web-js-sdk-1.3.1) (2023-06-23)

### Dependency Updates

* `core-js-sdk` updated to version `1.4.1`
## [1.3.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.10...web-js-sdk-1.3.0) (2023-06-22)

### Dependency Updates

* `core-js-sdk` updated to version `1.4.0`

### Features

* expose tokens constants ([#180](https://github.com/descope/descope-js/issues/180)) RELEASE ([b2e3482](https://github.com/descope/descope-js/commit/b2e3482fe4083811acce0ba2b755c0034d9c1699))

## [1.2.10](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.9...web-js-sdk-1.2.10) (2023-06-19)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.9`
## [1.2.9](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.8...web-js-sdk-1.2.9) (2023-06-12)

## [1.2.8](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.7...web-js-sdk-1.2.8) (2023-06-11)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.8`
## [1.2.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.6...web-js-sdk-1.2.7) (2023-05-29)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.7`
## [1.2.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.5...web-js-sdk-1.2.6) (2023-05-22)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.6`

### Reverts

* Revert - Revert feat: add oidc flow start param (#120) (#129) (#134) ([a8c7e90](https://github.com/descope/descope-js/commit/a8c7e9049985bf1ae1389ac1ada06342594a9c92)), closes [#120](https://github.com/descope/descope-js/issues/120) [#129](https://github.com/descope/descope-js/issues/129) [#134](https://github.com/descope/descope-js/issues/134)

## [1.2.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.4...web-js-sdk-1.2.5) (2023-05-21)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.5`

### Bug Fixes

* add types to package.json#exports RELEASE ([#136](https://github.com/descope/descope-js/issues/136)) ([4b11b70](https://github.com/descope/descope-js/commit/4b11b7029474eed9644f57c3aeb52729a0a4d4b7))

## [1.2.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.3...web-js-sdk-1.2.4) (2023-05-21)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.4`
## [1.2.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.2...web-js-sdk-1.2.3) (2023-05-20)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.3`
## [1.2.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.1...web-js-sdk-1.2.2) (2023-05-19)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.2`

### Reverts

* Revert feat: add oidc flow start param (#120) (#129) ([1a43b2d](https://github.com/descope/descope-js/commit/1a43b2d8137b3bccc4a249598ad08a9a6f66b27a)), closes [#120](https://github.com/descope/descope-js/issues/120) [#129](https://github.com/descope/descope-js/issues/129)

## [1.2.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.2.0...web-js-sdk-1.2.1) (2023-05-17)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.1`
## [1.2.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.1.6...web-js-sdk-1.2.0) (2023-05-11)

### Dependency Updates

* `core-js-sdk` updated to version `1.3.0`

### Features

* add oidc flow start param ([#120](https://github.com/descope/descope-js/issues/120)) ([44248e3](https://github.com/descope/descope-js/commit/44248e3ca7d5f4aaf1dc50e7f369d03a98a55d73))

## [1.1.6](https://github.com/descope/descope-js/compare/web-js-sdk-1.1.5...web-js-sdk-1.1.6) (2023-05-08)


### Bug Fixes

* **deps:** update dependency js-cookie to v3.0.5 ([#116](https://github.com/descope/descope-js/issues/116)) ([a752746](https://github.com/descope/descope-js/commit/a752746847ced4687666d3c902465aa86ed7005f))

## [1.1.5](https://github.com/descope/descope-js/compare/web-js-sdk-1.1.4...web-js-sdk-1.1.5) (2023-05-05)

### Dependency Updates

* `core-js-sdk` updated to version `1.2.3`
## [1.1.4](https://github.com/descope/descope-js/compare/web-js-sdk-1.1.3...web-js-sdk-1.1.4) (2023-05-05)


### Bug Fixes

* **deps:** update dependency js-cookie to v3.0.4 ([#114](https://github.com/descope/descope-js/issues/114)) ([ffd9bb6](https://github.com/descope/descope-js/commit/ffd9bb631fcbd63c731c14f84526d98b1ff4c2ef))

## [1.1.3](https://github.com/descope/descope-js/compare/web-js-sdk-1.1.2...web-js-sdk-1.1.3) (2023-05-03)

### Dependency Updates

* `core-js-sdk` updated to version `1.2.2`
## [1.1.2](https://github.com/descope/descope-js/compare/web-js-sdk-1.1.1...web-js-sdk-1.1.2) (2023-05-03)

### Dependency Updates

* `core-js-sdk` updated to version `1.2.1`
## [1.1.1](https://github.com/descope/descope-js/compare/web-js-sdk-1.1.0...web-js-sdk-1.1.1) (2023-05-03)

### Dependency Updates

* `core-js-sdk` updated to version `1.2.0`
## [1.1.0](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.21...web-js-sdk-1.1.0) (2023-05-01)

### Dependency Updates

* `core-js-sdk` updated to version `1.1.0`

### Features

* wc redirect auth ([#98](https://github.com/descope/descope-js/issues/98)) ([66980f2](https://github.com/descope/descope-js/commit/66980f222796c13220875dcd96f47256eb4769b6))


### Bug Fixes

* **deps:** update dependency @fingerprintjs/fingerprintjs-pro to v3.8.3 ([#107](https://github.com/descope/descope-js/issues/107)) ([ac42025](https://github.com/descope/descope-js/commit/ac420259d0462adf0ccd07487d4c81424a0f29c1))

## [1.0.21](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.20...web-js-sdk-1.0.21) (2023-04-25)

## [1.0.20](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.19...web-js-sdk-1.0.20) (2023-04-24)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.19`
## [1.0.19](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.18...web-js-sdk-1.0.19) (2023-04-22)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.18`

### Bug Fixes

* remove oauth redirect ([#96](https://github.com/descope/descope-js/issues/96)) ([7a6c49b](https://github.com/descope/descope-js/commit/7a6c49bd68b20d4167863252dc3f5acbfadbb3bd))

## [1.0.18](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.17...web-js-sdk-1.0.18) (2023-04-19)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.17`
## [1.0.17](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.16...web-js-sdk-1.0.17) (2023-04-19)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.16`
## [1.0.16](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.15...web-js-sdk-1.0.16) (2023-04-12)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.15`
## [1.0.15](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.14...web-js-sdk-1.0.15) (2023-04-12)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.14`
## [1.0.14](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.13...web-js-sdk-1.0.14) (2023-04-12)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.13`
## [1.0.13](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.12...web-js-sdk-1.0.13) (2023-04-10)

## [1.0.12](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.11...web-js-sdk-1.0.12) (2023-04-09)

## [1.0.11](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.10...web-js-sdk-1.0.11) (2023-04-03)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.12`
## [1.0.10](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.9...web-js-sdk-1.0.10) (2023-03-31)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.11`
## [1.0.9](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.8...web-js-sdk-1.0.9) (2023-03-29)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.10`

### Bug Fixes

* overriding response clone fn - RELEASE ([#61](https://github.com/descope/descope-js/issues/61)) ([1cb8a83](https://github.com/descope/descope-js/commit/1cb8a83817f9ca68d6506315c68ecb9233c0756b))

## [1.0.8](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.7...web-js-sdk-1.0.8) (2023-03-26)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.9`
## [1.0.7](https://github.com/descope/descope-js/compare/web-js-sdk-1.0.6...web-js-sdk-1.0.7) (2023-03-26)

### Dependency Updates

* `core-js-sdk` updated to version `1.0.8`
# Changelog
