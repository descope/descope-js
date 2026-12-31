# Changelog

This file was generated using [@jscutlery/semver](https://github.com/jscutlery/semver).

## [2.85.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.84.0...core-js-sdk-2.85.0) (2026-12-31)


### Features

* **web-component:** re-check live screen conditions while typing RELEASE ([#1596](https://github.com/descope/descope-js/issues/1596)) ([ef6ff97](https://github.com/descope/descope-js/commit/ef6ff97337d6cc4f05783bb00455321b93ee46cb)), closes [backend#4349](https://github.com/descope/backend/issues/4349) [descope/backend#5028](https://github.com/descope/backend/issues/5028)

## [2.84.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.83.0...core-js-sdk-2.84.0) (2026-12-25)


### Features

* **core-js-sdk:** accept optional ssoAppId in selectTenant ([#1631](https://github.com/descope/descope-js/issues/1631)) ([fa2bb72](https://github.com/descope/descope-js/commit/fa2bb72bbc1041bd9853029247e41e16d4ce13e8))

## [2.83.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.82.0...core-js-sdk-2.83.0) (2026-12-22)


### Features

* **core-js-sdk:** expose user's per-tenant status in user tenant associations ([#1624](https://github.com/descope/descope-js/issues/1624)) ([502d018](https://github.com/descope/descope-js/commit/502d0181f572999507fac412b4a3baadee8d5640))

## [2.82.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.81.0...core-js-sdk-2.82.0) (2026-12-17)


### Features

* **web-component:** passkey-domain attribute for flows ([#1614](https://github.com/descope/descope-js/issues/1614)) ([e78b276](https://github.com/descope/descope-js/commit/e78b27650895b96d94aea1b94295cb1826616f4b))

## [2.81.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.80.0...core-js-sdk-2.81.0) (2026-12-10)


### Features

* add wallet APIs and handle wallet flow steps ([#1582](https://github.com/descope/descope-js/issues/1582)) ([c05a8cf](https://github.com/descope/descope-js/commit/c05a8cfa23634e1a705737b1cf5040771752b555))
* **core-js-sdk:** add resource option to access key exchange RELEASE ([#1598](https://github.com/descope/descope-js/issues/1598)) ([9ddd8b3](https://github.com/descope/descope-js/commit/9ddd8b3f5efdb66a13589931f734c413acecb310))


### Bug Fixes

* **core-js-sdk:** redact authorization headers, cookies and tokens in fe ([#1570](https://github.com/descope/descope-js/issues/1570)) ([6874f5e](https://github.com/descope/descope-js/commit/6874f5e27c62a660f2f5c5f25670ce9cbfbd9f9d))

## [2.79.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.78.0...core-js-sdk-2.79.0) (2026-11-26)


### Features

* **sdks:** add SSO single logout options to logout and logoutAll RELEASE ([#1568](https://github.com/descope/descope-js/issues/1568)) ([63b6e5b](https://github.com/descope/descope-js/commit/63b6e5b6e9abd03bfb38cad675b147f8e843b5f1))
* **web-js-sdk:** send authenticatorAttachment and add externalPasskey to JWTResponse ([#1563](https://github.com/descope/descope-js/issues/1563)) ([b03a9d2](https://github.com/descope/descope-js/commit/b03a9d27635db9a372321d062c12e03f815d3b89))

## [2.78.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.77.0...core-js-sdk-2.78.0) (2026-11-08)


### Features

* **web-component:** support browser email verification in flows ([#1547](https://github.com/descope/descope-js/issues/1547)) ([8d9f5c5](https://github.com/descope/descope-js/commit/8d9f5c5a9700329f05cac86ada9df6f19ee3e201))

## [2.77.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.76.0...core-js-sdk-2.77.0) (2026-10-17)


### Features

* **core-js-sdk:** add provisioning tenant fields to UserResponse ([#1516](https://github.com/descope/descope-js/issues/1516)) ([d477da5](https://github.com/descope/descope-js/commit/d477da5c529aef352634af6ea93e3f6e5465b7e6))

## [2.76.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.75.0...core-js-sdk-2.76.0) (2026-10-12)


### Features

* **core-js-sdk:** expose cf-ray as traceId on response errors RELEASE ([#1512](https://github.com/descope/descope-js/issues/1512)) ([8c09ede](https://github.com/descope/descope-js/commit/8c09ede7e09ea552a6090a7296a4f2e633b31508))

## [2.75.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.74.0...core-js-sdk-2.75.0) (2026-10-06)


### Features

* **core-js-sdk:** add lock fields to UserResponse ([#1507](https://github.com/descope/descope-js/issues/1507)) ([e3b90e1](https://github.com/descope/descope-js/commit/e3b90e15786e55eaf6c2252fcad1dcc1882df446)), closes [descope/node-sdk#813](https://github.com/descope/node-sdk/issues/813) [#1505](https://github.com/descope/descope-js/issues/1505)

## [2.74.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.73.0...core-js-sdk-2.74.0) (2026-09-27)


### Features

* **core-js-sdk:** add family fields to UserResponse ([#1498](https://github.com/descope/descope-js/issues/1498)) ([7e814cd](https://github.com/descope/descope-js/commit/7e814cdba88fbb5926880d919658424915f0f05c)), closes [descope/node-sdk#793](https://github.com/descope/node-sdk/issues/793)

## [2.73.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.72.0...core-js-sdk-2.73.0) (2026-09-17)


### Features

* **core-js-sdk:** support enchanted link over SMS ([#1483](https://github.com/descope/descope-js/issues/1483)) ([53a292d](https://github.com/descope/descope-js/commit/53a292d53894bd5c01506f8e22fb4349dcf5412b)), closes [descope/etc#18315](https://github.com/descope/etc/issues/18315)

## [2.72.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.71.0...core-js-sdk-2.72.0) (2026-09-16)


### Features

* **web-component:** track client-side form validation errors RELEASE ([#1482](https://github.com/descope/descope-js/issues/1482)) ([4846b6b](https://github.com/descope/descope-js/commit/4846b6b72a0e1a9e90e2dbe3600ac2d10d5ad675)), closes [descope/etc#15181](https://github.com/descope/etc/issues/15181) [descope/etc#15181](https://github.com/descope/etc/issues/15181)

## [2.71.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.70.1...core-js-sdk-2.71.0) (2026-09-10)


### Features

* support saving and retrieving Descope Known Device (DKD) Token from local storage ([#1474](https://github.com/descope/descope-js/issues/1474)) ([0518830](https://github.com/descope/descope-js/commit/05188302782bc1686be93407154a2b2d0256d4c0)), closes [#1290](https://github.com/descope/descope-js/issues/1290) [#1290](https://github.com/descope/descope-js/issues/1290)

## [2.70.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.70.0...core-js-sdk-2.70.1) (2026-09-08)


### Bug Fixes

* **core-js-sdk:** keep Response fields when a transformResponse hook is set ([#1481](https://github.com/descope/descope-js/issues/1481)) RELEASE ([c29b464](https://github.com/descope/descope-js/commit/c29b46417ac1a783da7c4c3d150b95b1d074b969))

## [2.70.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.69.0...core-js-sdk-2.70.0) (2026-08-24)


### Features

* **web-component:** opt-in send-session-token to expose session JWT claims to flows ([#1467](https://github.com/descope/descope-js/issues/1467)) RELEASE ([369d986](https://github.com/descope/descope-js/commit/369d986cbb895f268e924c9c782cf97b6d63e695))
* **widgets:** componentsConditionsMixin to apply server condition verdicts RELEASE ([#1463](https://github.com/descope/descope-js/issues/1463)) ([68634d1](https://github.com/descope/descope-js/commit/68634d17097e9687c96d088ab1ad7cecdd889cbb)), closes [descope/etc#17289](https://github.com/descope/etc/issues/17289)

## [2.69.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.68.0...core-js-sdk-2.69.0) (2026-08-17)


### Features

* **telemetry:** add opt-in AWS CloudWatch RUM debug telemetry for web-component SDK RELEASE ([#1461](https://github.com/descope/descope-js/issues/1461)) ([0e02d52](https://github.com/descope/descope-js/commit/0e02d52263fc22d876efa907a336449214f8f8c4)), closes [#1446](https://github.com/descope/descope-js/issues/1446) [descope/backend#2045](https://github.com/descope/backend/issues/2045) [descope/etc#13172](https://github.com/descope/etc/issues/13172) [descope/backend#2045](https://github.com/descope/backend/issues/2045)

## [2.68.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.67.1...core-js-sdk-2.68.0) (2026-08-10)


### Features

* **widgets:** Support UserMgmt Filter ([#1422](https://github.com/descope/descope-js/issues/1422)) ([ce182e9](https://github.com/descope/descope-js/commit/ce182e96c7f29558ad2b38ebb7513beaa030ca7e)), closes [/github.com/descope/etc/issues/14302#issuecomment-5178241391](https://github.com/descope//github.com/descope/etc/issues/14302/issues/issuecomment-5178241391)

## [2.67.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.67.0...core-js-sdk-2.67.1) (2026-08-09)


### Bug Fixes

* **core-js-sdk:** make webauthn origin and name optional ([#1455](https://github.com/descope/descope-js/issues/1455)) RELEASE ([a2e27e4](https://github.com/descope/descope-js/commit/a2e27e492fd646bb3d03d2564b0c7bec183cc523))

## [2.67.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.66.0...core-js-sdk-2.67.0) (2026-07-12)


### Features

* **core-js:** expose externalToken on JWTResponse ([#1435](https://github.com/descope/descope-js/issues/1435)) RELEASE ([7e248bf](https://github.com/descope/descope-js/commit/7e248bfd1f73556f3ab87f5c5fa5f950b0af1e40))

## [2.66.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.65.0...core-js-sdk-2.66.0) (2026-06-28)


### Features

* **core-js-sdk:** add mfa option to webauthn passkey enrollment ([#1427](https://github.com/descope/descope-js/issues/1427)) ([0cf282d](https://github.com/descope/descope-js/commit/0cf282db97ed59ed3344a0c77f129385a308f996)), closes [descope/etc#16573](https://github.com/descope/etc/issues/16573)

## [2.65.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.64.0...core-js-sdk-2.65.0) (2026-06-25)


### Features

* Added SSO Functions (left SAML for BC) ([#1425](https://github.com/descope/descope-js/issues/1425)) ([79d6363](https://github.com/descope/descope-js/commit/79d63636a44ea8f5d48c9de708b8d502ced83717))

## [2.64.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.63.0...core-js-sdk-2.64.0) (2026-06-22)


### Features

* **core-js-sdk:** also retry on transient status code 520 RELEASE ([#1423](https://github.com/descope/descope-js/issues/1423)) RELEASE ([1876b86](https://github.com/descope/descope-js/commit/1876b862cceb7406b897dd9db583dc6a9b4117d0)), closes [descope/go-sdk#775](https://github.com/descope/go-sdk/issues/775) [descope/python-sdk#1581](https://github.com/descope/python-sdk/issues/1581)

## [2.63.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.62.2...core-js-sdk-2.63.0) (2026-06-21)


### Features

* **core-js-sdk:** add mfa option to OTP update phone/email ([#1420](https://github.com/descope/descope-js/issues/1420)) ([8d43092](https://github.com/descope/descope-js/commit/8d43092c8860b55ff01119ff746bd939edef81cc)), closes [descope/etc#16372](https://github.com/descope/etc/issues/16372)

## [2.62.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.62.1...core-js-sdk-2.62.2) (2026-06-09)


### Bug Fixes

* **core-js-sdk:** declare tslib as a runtime dependency RELEASE ([#1411](https://github.com/descope/descope-js/issues/1411)) ([f1a3f72](https://github.com/descope/descope-js/commit/f1a3f720c8af0820adbebc234c9bfb80636d914b))

## [2.62.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.62.0...core-js-sdk-2.62.1) (2026-06-07)


### Bug Fixes

* **core-js-sdk:** add react-native build target (es2016) ([#1408](https://github.com/descope/descope-js/issues/1408)) RELEASE ([45ef6b9](https://github.com/descope/descope-js/commit/45ef6b9db52a383485619894f223367bebd6af78))

## [2.62.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.61.0...core-js-sdk-2.62.0) (2026-05-25)


### Features

* Add option to submit custom app id in query param - RELEASE ([#1394](https://github.com/descope/descope-js/issues/1394)) ([c814443](https://github.com/descope/descope-js/commit/c814443b978c86a9e985e97554d44a5eeca354b4))

## [2.61.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.60.0...core-js-sdk-2.61.0) (2026-05-11)


### Features

* add tenantId to auth method options for tenant user isolation ([#1371](https://github.com/descope/descope-js/issues/1371)) ([a91c636](https://github.com/descope/descope-js/commit/a91c636caaf363c671d6d7486a57f8c441781b32))

## [2.60.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.59.1...core-js-sdk-2.60.0) (2026-04-29)


### Features

* **wc:** add externalAuthRedirect to nativeOptions ([#1374](https://github.com/descope/descope-js/issues/1374)) RELEASE ([574897f](https://github.com/descope/descope-js/commit/574897f22de43340f33349b7bab1689993b7dc5e))

## [2.59.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.59.0...core-js-sdk-2.59.1) (2026-04-21)

## [2.59.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.58.2...core-js-sdk-2.59.0) (2026-04-20)


### Features

* change flow api version to v2 ([#1323](https://github.com/descope/descope-js/issues/1323)) ([756096e](https://github.com/descope/descope-js/commit/756096ecff1678686a2ad77f02428fb1bcf49535))
* **wc:** add WS-Fed IDP form POST support with correct field names RELEASE ([#1368](https://github.com/descope/descope-js/issues/1368)) ([970ac83](https://github.com/descope/descope-js/commit/970ac8385dd8794d434a42b43b69c571d61758c4)), closes [descope/etc#15054](https://github.com/descope/etc/issues/15054) [descope/descope#536](https://github.com/descope/descope/issues/536)

## [2.58.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.58.1...core-js-sdk-2.58.2) (2026-04-20)


### Bug Fixes

* **types:** add permissions array to usertenants type ([#1357](https://github.com/descope/descope-js/issues/1357)) ([18f06bc](https://github.com/descope/descope-js/commit/18f06bc08b923a3b0c8b777110466b0ddfcc9fe7))
* **wc:** add wsfedIdpStateId URL param support for WS-Fed IDP flow RELEASE ([#1367](https://github.com/descope/descope-js/issues/1367)) ([b146bec](https://github.com/descope/descope-js/commit/b146bec3670ae33974331731929482e884d23c85)), closes [descope/etc#15054](https://github.com/descope/etc/issues/15054) [descope/descope#532](https://github.com/descope/descope/issues/532)

## [2.58.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.58.0...core-js-sdk-2.58.1) (2026-04-13)


### Bug Fixes

* **core-js-sdk:** use set-cookie-parser for correct multi-cookie parsing ([#1365](https://github.com/descope/descope-js/issues/1365)) RELEASE ([e92e848](https://github.com/descope/descope-js/commit/e92e8487e936f1e1af8c67b7b231516eb1eeabce))

## [2.58.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.57.0...core-js-sdk-2.58.0) (2026-03-23)


### Features

* Add support for server-configured refresh cookie names for web ([#1343](https://github.com/descope/descope-js/issues/1343)) ([ec33c70](https://github.com/descope/descope-js/commit/ec33c70cd005f64e543db5d7388a3100123adc26))
* **http:** retry requests on transient error status codes RELEASE ([#1351](https://github.com/descope/descope-js/issues/1351)) ([4e274ac](https://github.com/descope/descope-js/commit/4e274acdab55d1a7b3d1f2e4f903ba2dfaf78cb4))

## [2.57.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.56.2...core-js-sdk-2.57.0) (2026-01-29)


### Features

* **outbound:** add support for external identifier in flows and sdks ([#1313](https://github.com/descope/descope-js/issues/1313)) ([63877a8](https://github.com/descope/descope-js/commit/63877a8b9eb183467211fb41b8eef15d27a23730)), closes [descope/etc#13777](https://github.com/descope/etc/issues/13777)

## [2.56.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.56.1...core-js-sdk-2.56.2) (2026-01-21)


### Bug Fixes

* improve session invalidation ([#1303](https://github.com/descope/descope-js/issues/1303)) ([5d4cd88](https://github.com/descope/descope-js/commit/5d4cd88c9a437651059f37add673827843b5ea42))

## [2.56.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.56.0...core-js-sdk-2.56.1) (2026-01-04)


### Bug Fixes

* Fix `im` delivery method ([#1301](https://github.com/descope/descope-js/issues/1301)) RELEASE ([256e7a6](https://github.com/descope/descope-js/commit/256e7a61af3c873b278ee252938f2589335d8366))

## [2.56.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.55.0...core-js-sdk-2.56.0) (2026-01-01)


### Features

* session inactivity improvement  ([#1300](https://github.com/descope/descope-js/issues/1300)) RELEASE ([eeeaec0](https://github.com/descope/descope-js/commit/eeeaec072d1a9dffcd9c87332e97b02ad1d4ca85))

## [2.55.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.54.0...core-js-sdk-2.55.0) (2025-12-30)


### Features

* Add `im` to delivery methods ([#1298](https://github.com/descope/descope-js/issues/1298)) RELEASE ([f0d5910](https://github.com/descope/descope-js/commit/f0d5910d8b07c5093afaeee5509e1b82802fa912))

## [2.54.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.53.1...core-js-sdk-2.54.0) (2025-12-24)


### Features

* support saving and retrieving Descope Trusted Device (DTD) Token from local storage ([#1290](https://github.com/descope/descope-js/issues/1290)) ([a784230](https://github.com/descope/descope-js/commit/a7842303b09aa49bfb2fa37ed1231d1cb1a9c5e3))

## [2.53.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.53.0...core-js-sdk-2.53.1) (2025-12-03)

## [2.53.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.52.2...core-js-sdk-2.53.0) (2025-12-01)


### Features

* add custom screen indication to the flow REST calls RELEASE ([#1269](https://github.com/descope/descope-js/issues/1269)) ([d1b21d1](https://github.com/descope/descope-js/commit/d1b21d19746c715c872f21ab6df8946c572e9294))

## [2.52.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.52.1...core-js-sdk-2.52.2) (2025-11-09)

## [2.52.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.52.0...core-js-sdk-2.52.1) (2025-11-06)

## [2.52.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.51.0...core-js-sdk-2.52.0) (2025-10-23)


### Features

* Add output to success event ([#1244](https://github.com/descope/descope-js/issues/1244)) RELEASE ([eae6357](https://github.com/descope/descope-js/commit/eae63570a342dc0919d5196fb79b4ffc035a2524))

## [2.51.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.50.1...core-js-sdk-2.51.0) (2025-10-22)


### Features

* **core-js-sdk:** pass providerId on *.sign{up,in} ([#1239](https://github.com/descope/descope-js/issues/1239)) ([afcb639](https://github.com/descope/descope-js/commit/afcb6394d56135b6a79d5c784887bdd0891eac9d))

## [2.50.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.50.0...core-js-sdk-2.50.1) (2025-09-28)

## [2.50.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.49.0...core-js-sdk-2.50.0) (2025-09-10)


### Features

* Add JWTResponse#Claims globally ([#1199](https://github.com/descope/descope-js/issues/1199)) ([52c0dfd](https://github.com/descope/descope-js/commit/52c0dfdcc5bba2521bc8117c17b6983d46ba1843))

## [2.49.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.48.0...core-js-sdk-2.49.0) (2025-08-28)


### Features

* Add loginHint and forceAuthn to saml start RELEASE ([#1192](https://github.com/descope/descope-js/issues/1192)) ([5314bf3](https://github.com/descope/descope-js/commit/5314bf32f7f95676763064c63488a5b1aeae44ad))

## [2.48.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.47.0...core-js-sdk-2.48.0) (2025-08-26)


### Features

* try refresh API on init ([#1182](https://github.com/descope/descope-js/issues/1182)) RELEASE ([efd89fa](https://github.com/descope/descope-js/commit/efd89fa5c09f3b2b0299a7a8779c601fd3fa96d6)), closes [/#diff-b54ba820e510c7d454f01a60518f72e5733d0b0080845ca8876fec6f13747c41R64-R65](https://github.com/descope///issues/diff-b54ba820e510c7d454f01a60518f72e5733d0b0080845ca8876fec6f13747c41R64-R65) [/#diff-b54ba820e510c7d454f01a60518f72e5733d0b0080845ca8876fec6f13747c41R74-R82](https://github.com/descope///issues/diff-b54ba820e510c7d454f01a60518f72e5733d0b0080845ca8876fec6f13747c41R74-R82) [/#diff-ae711197d7d2a9a89b857b679df66e4ac741a0f52dac4da7e49240f7fc40d03fL21-R24](https://github.com/descope///issues/diff-ae711197d7d2a9a89b857b679df66e4ac741a0f52dac4da7e49240f7fc40d03fL21-R24) [/#diff-ae711197d7d2a9a89b857b679df66e4ac741a0f52dac4da7e49240f7fc40d03fR61](https://github.com/descope///issues/diff-ae711197d7d2a9a89b857b679df66e4ac741a0f52dac4da7e49240f7fc40d03fR61)

## [2.47.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.46.2...core-js-sdk-2.47.0) (2025-08-25)


### Features

* Add tenant options to outbound connect. RELEASE ([#1190](https://github.com/descope/descope-js/issues/1190)) ([863be93](https://github.com/descope/descope-js/commit/863be931feedf8775841a0f461c6322eed36cc3b))

## [2.46.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.46.1...core-js-sdk-2.46.2) (2025-08-19)


### Bug Fixes

* issue 11792 RELEASE ([#1189](https://github.com/descope/descope-js/issues/1189)) ([7251130](https://github.com/descope/descope-js/commit/7251130167f4662aa6ecba842aeb1fc2e6830ec4))

## [2.46.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.46.0...core-js-sdk-2.46.1) (2025-08-17)

## [2.46.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.45.0...core-js-sdk-2.46.0) (2025-08-14)


### Features

* add oidcResource parameter to SDK start options ([#1184](https://github.com/descope/descope-js/issues/1184)) ([4ef0fda](https://github.com/descope/descope-js/commit/4ef0fda693ea86b235d843dee6a261127d768c6f))

## [2.45.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.44.5...core-js-sdk-2.45.0) (2025-08-07)


### Features

* added the option to add external request id to requests - React SDK only ([#1177](https://github.com/descope/descope-js/issues/1177)) ([b1d353b](https://github.com/descope/descope-js/commit/b1d353b8a9855498286eec96b6213bb68620e5ef))

## [2.44.5](https://github.com/descope/descope-js/compare/core-js-sdk-2.44.4...core-js-sdk-2.44.5) (2025-08-05)


### Bug Fixes

* rename outbound connect redirect url param RELEASE ([#1178](https://github.com/descope/descope-js/issues/1178)) ([5141a6b](https://github.com/descope/descope-js/commit/5141a6b76f5e528a3932afa35ec1e8b29a923ed1))

## [2.44.4](https://github.com/descope/descope-js/compare/core-js-sdk-2.44.3...core-js-sdk-2.44.4) (2025-07-10)


### Bug Fixes

* Issue 11222 - retry on 521 and 524 ([#1151](https://github.com/descope/descope-js/issues/1151)) ([fa09b60](https://github.com/descope/descope-js/commit/fa09b60a848e7caff76d0a097853078e2eb51a41))

## [2.44.3](https://github.com/descope/descope-js/compare/core-js-sdk-2.44.2...core-js-sdk-2.44.3) (2025-06-11)


### Bug Fixes

* created time type ([#1096](https://github.com/descope/descope-js/issues/1096)) RELEASE ([2a8ef80](https://github.com/descope/descope-js/commit/2a8ef808c589947a429dd63ed73bbc8d6860477a))

## [2.44.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.44.1...core-js-sdk-2.44.2) (2025-06-11)

## [2.44.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.44.0...core-js-sdk-2.44.1) (2025-05-15)


### Bug Fixes

* Issue9119 RELEASE ([#1118](https://github.com/descope/descope-js/issues/1118)) RELEASE ([78a5583](https://github.com/descope/descope-js/commit/78a55837ca7ecdef9273d3e79402c17ab39ead49))

## [2.44.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.43.1...core-js-sdk-2.44.0) (2025-04-29)


### Features

* Add default project ID header to core ([#1103](https://github.com/descope/descope-js/issues/1103)) RELEASE ([f59033c](https://github.com/descope/descope-js/commit/f59033cbde29c52419e042bec1ff31be42869899))

## [2.43.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.43.0...core-js-sdk-2.43.1) (2025-04-21)

## [2.43.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.42.0...core-js-sdk-2.43.0) (2025-04-10)


### Features

* outbound connect api ([#1084](https://github.com/descope/descope-js/issues/1084)) ([bc0b310](https://github.com/descope/descope-js/commit/bc0b310b72d81e46bb6a0f9d97587441134deb35))

## [2.42.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.41.0...core-js-sdk-2.42.0) (2025-04-09)


### Features

* add support in outbound apps ([#1078](https://github.com/descope/descope-js/issues/1078)) ([35f9623](https://github.com/descope/descope-js/commit/35f96237e192e6c302dbccf8b8826c506baf7abf))

## [2.41.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.40.0...core-js-sdk-2.41.0) (2025-04-02)


### Features

* pass external token ([#1067](https://github.com/descope/descope-js/issues/1067)) RELEASE ([2ce500f](https://github.com/descope/descope-js/commit/2ce500fa195df1a9d27bfaae4ba79bf046f27fb6))

## [2.40.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.39.0...core-js-sdk-2.40.0) (2025-03-21)


### Features

* Add exchangeProviderToken API to onetap ([#1029](https://github.com/descope/descope-js/issues/1029)) ([c78ffe4](https://github.com/descope/descope-js/commit/c78ffe41fad786db8d457ad97c23fcd33a0700f9))


### Bug Fixes

* allow empty token on webauthn update ([#1059](https://github.com/descope/descope-js/issues/1059)) RELEASE ([34d6896](https://github.com/descope/descope-js/commit/34d689670dd63443113ea5f341b300cb5debe1fb))

## [2.39.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.38.0...core-js-sdk-2.39.0) (2025-03-19)


### Features

* Add SCIM attribute to user RELEASE ([164cefb](https://github.com/descope/descope-js/commit/164cefba08b2c4c227604fb77d289a60472a35ff))

## [2.38.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.37.0...core-js-sdk-2.38.0) (2025-03-06)


### Features

* get current tenant ([#1040](https://github.com/descope/descope-js/issues/1040)) ([76e6f6c](https://github.com/descope/descope-js/commit/76e6f6ccd925ebc5425669f8137ff74480ab9911))

## [2.37.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.36.0...core-js-sdk-2.37.0) (2025-03-04)


### Features

* http session cookie ([#1032](https://github.com/descope/descope-js/issues/1032)) ([0cd7ee3](https://github.com/descope/descope-js/commit/0cd7ee35b4559b6bfd6c446c0c5e2c99e00d8131))

## [2.36.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.35.0...core-js-sdk-2.36.0) (2025-02-24)


### Features

* support cookie rename ([#1025](https://github.com/descope/descope-js/issues/1025)) RELEASE ([cc90806](https://github.com/descope/descope-js/commit/cc90806d8c97d1579d89921ee23c9bf846d11b5f))

## [2.35.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.34.0...core-js-sdk-2.35.0) (2025-02-20)


### Features

* Multi SSO - allow to pass sso ID for sso start method ([#1026](https://github.com/descope/descope-js/issues/1026)) ([be5a6ad](https://github.com/descope/descope-js/commit/be5a6adb20d6af26d04f35636e433d70eae58f4d))

## [2.34.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.33.6...core-js-sdk-2.34.0) (2025-02-11)


### Features

* Custom screens support RELEASE ([#1012](https://github.com/descope/descope-js/issues/1012)) ([20e310d](https://github.com/descope/descope-js/commit/20e310d48f070260a896c9fab0f2b96ef5ccbb3a))

## [2.33.6](https://github.com/descope/descope-js/compare/core-js-sdk-2.33.5...core-js-sdk-2.33.6) (2025-02-11)


### Bug Fixes

* add baseCdnUrl attribute in all packages ([#1014](https://github.com/descope/descope-js/issues/1014)) ([c78190a](https://github.com/descope/descope-js/commit/c78190ac4992a158ebbac79e55da1dab2d4c11a0))

## [2.33.5](https://github.com/descope/descope-js/compare/core-js-sdk-2.33.4...core-js-sdk-2.33.5) (2025-02-02)

## [2.33.4](https://github.com/descope/descope-js/compare/core-js-sdk-2.33.3...core-js-sdk-2.33.4) (2025-02-02)

## [2.33.3](https://github.com/descope/descope-js/compare/core-js-sdk-2.33.2...core-js-sdk-2.33.3) (2025-02-01)

## [2.33.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.33.1...core-js-sdk-2.33.2) (2025-02-01)

## [2.33.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.33.0...core-js-sdk-2.33.1) (2025-02-01)

## [2.33.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.32.0...core-js-sdk-2.33.0) (2024-12-08)


### Features

* Add thirdPartyAppStateId and scopes parameters for third party application ([#856](https://github.com/descope/descope-js/issues/856)) ([fa95d30](https://github.com/descope/descope-js/commit/fa95d30810599cf4a198b09b96b36b7e4c284464))

## [2.32.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.31.0...core-js-sdk-2.32.0) (2024-12-04)


### Features

* Css vars ([#853](https://github.com/descope/descope-js/issues/853)) ([a49be2b](https://github.com/descope/descope-js/commit/a49be2b67b7eb8e3535647a94960f59396c70a0b))

## [2.31.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.30.1...core-js-sdk-2.31.0) (2024-11-16)


### Features

* Add the revokeOtherSessions attribute in LoginOptions RELEASE ([#848](https://github.com/descope/descope-js/issues/848)) ([fca695f](https://github.com/descope/descope-js/commit/fca695fa4ab079791c969590694912a5b2daf74f))

## [2.30.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.30.0...core-js-sdk-2.30.1) (2024-11-14)

## [2.30.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.29.1...core-js-sdk-2.30.0) (2024-11-13)


### Features

* Logout previous sessions RELEASE ([#846](https://github.com/descope/descope-js/issues/846)) ([193b640](https://github.com/descope/descope-js/commit/193b640bb81b157d172ca4e58d32f742e97009fe))

## [2.29.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.29.0...core-js-sdk-2.29.1) (2024-10-29)

## [2.29.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.28.0...core-js-sdk-2.29.0) (2024-10-26)


### Features

* Add support for templateId in LoginOptions and SignUpOptions ([#827](https://github.com/descope/descope-js/issues/827)) ([5c0a591](https://github.com/descope/descope-js/commit/5c0a591cf7f63645d440caf6e699631b7a5bcd97))

## [2.28.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.27.0...core-js-sdk-2.28.0) (2024-10-22)


### Features

* Add a new native action and state ([#815](https://github.com/descope/descope-js/issues/815)) RELEASE ([575774c](https://github.com/descope/descope-js/commit/575774c74ac47a193edc30668f9e95c7f2049829))
* send all flow versions during start ([#819](https://github.com/descope/descope-js/issues/819)) ([9726ebc](https://github.com/descope/descope-js/commit/9726ebc96b9a6e77324bf3f5af13eea74e8ecf2d))

## [2.27.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.26.0...core-js-sdk-2.27.0) (2024-10-14)


### Features

* add sdk session id ([#814](https://github.com/descope/descope-js/issues/814)) ([9f8f5a6](https://github.com/descope/descope-js/commit/9f8f5a6a79f978919a0019991640bd69e06365f8))

## [2.26.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.25.1...core-js-sdk-2.26.0) (2024-09-29)


### Features

* Add passkeyOptions to all webauthn start calls ([#807](https://github.com/descope/descope-js/issues/807)) RELEASE ([a8e0909](https://github.com/descope/descope-js/commit/a8e09094f8afdb016f437a3bc3bb6c6586330840))

## [2.25.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.25.0...core-js-sdk-2.25.1) (2024-09-17)


### Bug Fixes

* Regression with encoding parameters ([#801](https://github.com/descope/descope-js/issues/801)) ([92105aa](https://github.com/descope/descope-js/commit/92105aaceb5fbfb1181acee90bd940680781d10b))

## [2.25.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.24.4...core-js-sdk-2.25.0) (2024-09-11)


### Features

* Get my tenants ([#794](https://github.com/descope/descope-js/issues/794)) ([e689111](https://github.com/descope/descope-js/commit/e689111153cb952b97a040d3e1c10ee90e0454bb))

## [2.24.4](https://github.com/descope/descope-js/compare/core-js-sdk-2.24.3...core-js-sdk-2.24.4) (2024-09-03)


### Bug Fixes

* upgrade jwt decode to 4.0.0. ([#789](https://github.com/descope/descope-js/issues/789)) RELEASE ([19e2cfd](https://github.com/descope/descope-js/commit/19e2cfde2fd061110fec8918e211f89909553f8a))

## [2.24.3](https://github.com/descope/descope-js/compare/core-js-sdk-2.24.2...core-js-sdk-2.24.3) (2024-08-20)

## [2.24.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.24.1...core-js-sdk-2.24.2) (2024-08-14)

## [2.24.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.24.0...core-js-sdk-2.24.1) (2024-08-07)


### Bug Fixes

* Issue6274 RELEASE ([#774](https://github.com/descope/descope-js/issues/774)) ([1c4b646](https://github.com/descope/descope-js/commit/1c4b64687da48d62339ccb78c2e8fde04e46e8b5))

## [2.24.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.23.5...core-js-sdk-2.24.0) (2024-07-25)


### Features

* OIDC error redirect URI ([#748](https://github.com/descope/descope-js/issues/748)) ([d1701fa](https://github.com/descope/descope-js/commit/d1701fa348d2de88891f13a5aea66115575d773f))

## [2.23.5](https://github.com/descope/descope-js/compare/core-js-sdk-2.23.4...core-js-sdk-2.23.5) (2024-07-23)


### Bug Fixes

* Vue sdk RELEASE ([#749](https://github.com/descope/descope-js/issues/749)) ([a487b5e](https://github.com/descope/descope-js/commit/a487b5e378d679a71622c79eead6249e0b550f40))

## [2.23.4](https://github.com/descope/descope-js/compare/core-js-sdk-2.23.3...core-js-sdk-2.23.4) (2024-07-21)

## [2.23.3](https://github.com/descope/descope-js/compare/core-js-sdk-2.23.2...core-js-sdk-2.23.3) (2024-07-19)

## [2.23.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.23.1...core-js-sdk-2.23.2) (2024-07-10)

## [2.23.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.23.0...core-js-sdk-2.23.1) (2024-07-05)

## [2.23.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.22.1...core-js-sdk-2.23.0) (2024-07-05)


### Features

* add oidc prompt parameter RELEASE ([#676](https://github.com/descope/descope-js/issues/676)) ([b5f7bcf](https://github.com/descope/descope-js/commit/b5f7bcf30e1ed203821cd53ddfe7d7eb1c97f326))

## [2.22.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.22.0...core-js-sdk-2.22.1) (2024-07-05)

## [2.22.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.21.0...core-js-sdk-2.22.0) (2024-07-04)


### Features

* Add Patch method to HTTP client ([#675](https://github.com/descope/descope-js/issues/675)) RELEASE ([131b814](https://github.com/descope/descope-js/commit/131b814344671a8c9df77d4629961a6da03bdf0a))

## [2.21.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.20.6...core-js-sdk-2.21.0) (2024-07-03)


### Features

* Log flow runner logs if they exists ([#672](https://github.com/descope/descope-js/issues/672)) ([811c088](https://github.com/descope/descope-js/commit/811c088d5fdd1efdd9622b57279f22d797b99e69))

## [2.20.6](https://github.com/descope/descope-js/compare/core-js-sdk-2.20.5...core-js-sdk-2.20.6) (2024-07-01)


### Bug Fixes

* add json content to flow api ([#659](https://github.com/descope/descope-js/issues/659)) ([79d35f0](https://github.com/descope/descope-js/commit/79d35f0b87c225e43d86694decf2ae1fc32e5ae8))

## [2.20.5](https://github.com/descope/descope-js/compare/core-js-sdk-2.20.4...core-js-sdk-2.20.5) (2024-06-30)

## [2.20.4](https://github.com/descope/descope-js/compare/core-js-sdk-2.20.3...core-js-sdk-2.20.4) (2024-06-28)


### Bug Fixes

* Add an explicit empty check in after request for old react native ([#658](https://github.com/descope/descope-js/issues/658)) RELEASE ([57e4873](https://github.com/descope/descope-js/commit/57e48736fc7f0dece7926beb0df3ed565058e400))

## [2.20.3](https://github.com/descope/descope-js/compare/core-js-sdk-2.20.2...core-js-sdk-2.20.3) (2024-06-27)

## [2.20.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.20.1...core-js-sdk-2.20.2) (2024-06-26)

## [2.20.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.20.0...core-js-sdk-2.20.1) (2024-06-26)

## [2.20.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.19.2...core-js-sdk-2.20.0) (2024-06-19)


### Features

* Support implicit grant type for native ([#635](https://github.com/descope/descope-js/issues/635)) ([3a64bde](https://github.com/descope/descope-js/commit/3a64bdefc1c6384dc6999cf0079b2a2097b0c4db))

## [2.19.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.19.1...core-js-sdk-2.19.2) (2024-06-19)

## [2.19.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.19.0...core-js-sdk-2.19.1) (2024-06-18)

## [2.19.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.18.2...core-js-sdk-2.19.0) (2024-06-16)


### Features

* HTTP Client buildUrl function RELEASE ([#631](https://github.com/descope/descope-js/issues/631)) ([b399cf7](https://github.com/descope/descope-js/commit/b399cf74f2e0e86d536a00bf77a19d7287f9f822))

## [2.18.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.18.1...core-js-sdk-2.18.2) (2024-06-05)

## [2.18.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.18.0...core-js-sdk-2.18.1) (2024-05-31)

## [2.18.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.17.4...core-js-sdk-2.18.0) (2024-05-30)


### Features

* get auth claims by current tenant if it matches ([#612](https://github.com/descope/descope-js/issues/612)) ([a0942c8](https://github.com/descope/descope-js/commit/a0942c8b3fec7350c520dcf301dd5d6e269854d5))

## [2.17.4](https://github.com/descope/descope-js/compare/core-js-sdk-2.17.3...core-js-sdk-2.17.4) (2024-05-29)

## [2.17.3](https://github.com/descope/descope-js/compare/core-js-sdk-2.17.2...core-js-sdk-2.17.3) (2024-05-28)

## [2.17.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.17.1...core-js-sdk-2.17.2) (2024-05-25)

## [2.17.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.17.0...core-js-sdk-2.17.1) (2024-05-21)

## [2.17.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.16.0...core-js-sdk-2.17.0) (2024-05-21)


### Features

* Add sign up options to password sign up ([#590](https://github.com/descope/descope-js/issues/590)) RELEASE ([41cb9d1](https://github.com/descope/descope-js/commit/41cb9d1eb016e8f8bcebf9cb5486ba308ae8f07b))

## [2.16.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.15.1...core-js-sdk-2.16.0) (2024-05-20)


### Features

* Add loginOptions to password sign in ([#587](https://github.com/descope/descope-js/issues/587)) ([6eb562a](https://github.com/descope/descope-js/commit/6eb562a763fbf35de1da21ab0443d81ed46d1529))

## [2.15.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.15.0...core-js-sdk-2.15.1) (2024-05-18)

## [2.15.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.10...core-js-sdk-2.15.0) (2024-05-16)


### Features

* Transform resp hook ([#581](https://github.com/descope/descope-js/issues/581)) RELEASE ([2bf1289](https://github.com/descope/descope-js/commit/2bf12891bc4130d31fd9f60ce15772adc20ca39f))

## [2.14.10](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.9...core-js-sdk-2.14.10) (2024-05-15)

## [2.14.9](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.8...core-js-sdk-2.14.9) (2024-05-12)


### Bug Fixes

* Replace URL building with string based operations ([#572](https://github.com/descope/descope-js/issues/572)) RELEASE ([c137d52](https://github.com/descope/descope-js/commit/c137d522262eaa98131745587f3f2446eeb349e1))

## [2.14.8](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.7...core-js-sdk-2.14.8) (2024-05-11)

## [2.14.7](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.6...core-js-sdk-2.14.7) (2024-05-07)

## [2.14.6](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.5...core-js-sdk-2.14.6) (2024-05-02)

## [2.14.5](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.4...core-js-sdk-2.14.5) (2024-04-30)

## [2.14.4](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.3...core-js-sdk-2.14.4) (2024-04-28)

## [2.14.3](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.2...core-js-sdk-2.14.3) (2024-04-27)

## [2.14.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.1...core-js-sdk-2.14.2) (2024-04-27)

## [2.14.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.14.0...core-js-sdk-2.14.1) (2024-04-21)

## [2.14.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.13.0...core-js-sdk-2.14.0) (2024-04-15)


### Features

* add open in a new tab ([#519](https://github.com/descope/descope-js/issues/519)) RELEASE ([dec2bd7](https://github.com/descope/descope-js/commit/dec2bd7ad0167f1bc51f60db90e76d535b9d66e2))

## [2.13.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.12.2...core-js-sdk-2.13.0) (2024-04-12)


### Features

* NOTP ([#505](https://github.com/descope/descope-js/issues/505)) RELEASE ([c1f1d79](https://github.com/descope/descope-js/commit/c1f1d79b311532fec6d5779dbdadf3f239b7df46))

## [2.12.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.12.1...core-js-sdk-2.12.2) (2024-04-11)

## [2.12.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.12.0...core-js-sdk-2.12.1) (2024-04-10)


### Bug Fixes

* **core-js-sdk:** allow path in baseurl ([#498](https://github.com/descope/descope-js/issues/498)) ([ea7c7a5](https://github.com/descope/descope-js/commit/ea7c7a56ea994cc09698c820a82e785757a3cc99))

## [2.12.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.15...core-js-sdk-2.12.0) (2024-04-02)


### Features

* OTP voice support RELEASE ([#487](https://github.com/descope/descope-js/issues/487)) ([ddc6345](https://github.com/descope/descope-js/commit/ddc634517a9742314e18947790c71ec98a8f5997))

## [2.11.15](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.14...core-js-sdk-2.11.15) (2024-03-24)

## [2.11.14](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.13...core-js-sdk-2.11.14) (2024-03-23)

## [2.11.13](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.12...core-js-sdk-2.11.13) (2024-03-23)

## [2.11.12](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.11...core-js-sdk-2.11.12) (2024-03-23)

## [2.11.11](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.10...core-js-sdk-2.11.11) (2024-03-23)

## [2.11.10](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.9...core-js-sdk-2.11.10) (2024-03-23)

## [2.11.9](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.8...core-js-sdk-2.11.9) (2024-03-22)

## [2.11.8](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.7...core-js-sdk-2.11.8) (2024-03-22)

## [2.11.7](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.6...core-js-sdk-2.11.7) (2024-03-22)

## [2.11.6](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.5...core-js-sdk-2.11.6) (2024-03-19)

## [2.11.5](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.4...core-js-sdk-2.11.5) (2024-03-19)


### Bug Fixes

* polyfil lodash get ([#439](https://github.com/descope/descope-js/issues/439)) RELEASE ([007734f](https://github.com/descope/descope-js/commit/007734f949f23bb48bf0a3bd427a07eafee88c23))

## [2.11.4](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.3...core-js-sdk-2.11.4) (2024-03-19)

## [2.11.3](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.2...core-js-sdk-2.11.3) (2024-03-05)

## [2.11.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.1...core-js-sdk-2.11.2) (2024-03-05)

## [2.11.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.11.0...core-js-sdk-2.11.1) (2024-03-04)

## [2.11.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.10.0...core-js-sdk-2.11.0) (2024-02-25)


### Features

* Add access keys custom claims ([#389](https://github.com/descope/descope-js/issues/389)) RELEASE ([518ac98](https://github.com/descope/descope-js/commit/518ac98a283a5d76480e2e9df8f50af312d01094))

## [2.10.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.9.1...core-js-sdk-2.10.0) (2024-02-07)


### Features

* OneTap support ([#376](https://github.com/descope/descope-js/issues/376)) ([343fb04](https://github.com/descope/descope-js/commit/343fb04c35904d24cfa855b55048dd3bef212edc))

## [2.9.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.9.0...core-js-sdk-2.9.1) (2024-02-04)

## [2.9.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.8.2...core-js-sdk-2.9.0) (2024-01-29)


### Features

* Add user history support for auth apis RELEASE ([#369](https://github.com/descope/descope-js/issues/369)) ([f80636f](https://github.com/descope/descope-js/commit/f80636f7af8944d405fcb3fe6a073ed56460b1e9))

## [2.8.2](https://github.com/descope/descope-js/compare/core-js-sdk-2.8.1...core-js-sdk-2.8.2) (2024-01-25)


### Bug Fixes

* update types RELEASE ([#359](https://github.com/descope/descope-js/issues/359)) ([b99a54c](https://github.com/descope/descope-js/commit/b99a54ca1590214d922170703ff07db4de1d55e5))

## [2.8.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.8.0...core-js-sdk-2.8.1) (2024-01-25)

## [2.8.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.7.0...core-js-sdk-2.8.0) (2024-01-10)


### Features

* support oidc login hint ([#349](https://github.com/descope/descope-js/issues/349)) ([c3d53b7](https://github.com/descope/descope-js/commit/c3d53b7208db916478e9ac71a57180ea210224cc))

## [2.7.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.6.0...core-js-sdk-2.7.0) (2024-01-08)


### Features

* componentsConfig ([#331](https://github.com/descope/descope-js/issues/331)) ([9bfd05b](https://github.com/descope/descope-js/commit/9bfd05b99d6dffa0db8fff2f002105548904bc09))

## [2.6.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.5.1...core-js-sdk-2.6.0) (2023-12-31)


### Features

* Extract region from project ID ([#344](https://github.com/descope/descope-js/issues/344)) ([bfd167a](https://github.com/descope/descope-js/commit/bfd167a659be634bf207682c9798a9c0299be815))

## [2.5.1](https://github.com/descope/descope-js/compare/core-js-sdk-2.5.0...core-js-sdk-2.5.1) (2023-12-27)


### Bug Fixes

* Remove embedded from DeliveryPhone RELEASE ([#343](https://github.com/descope/descope-js/issues/343)) ([d1e4a42](https://github.com/descope/descope-js/commit/d1e4a42c6138bfafc66c3d76e2cfdf3ef01d4693))

## [2.5.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.4.0...core-js-sdk-2.5.0) (2023-12-27)


### Features

* Add embedded delivery method ([#341](https://github.com/descope/descope-js/issues/341)) ([31b9f3c](https://github.com/descope/descope-js/commit/31b9f3c68406bfe5b9415f614a6adbeb3add2278))


### Bug Fixes

* export login options RELEASE ([#342](https://github.com/descope/descope-js/issues/342)) ([ea69548](https://github.com/descope/descope-js/commit/ea69548baa83a1672438f506dfeb040fad130a3b))

## [2.4.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.3.0...core-js-sdk-2.4.0) (2023-12-21)


### Features

* allow caller to omit cookiePolicy ([#336](https://github.com/descope/descope-js/issues/336)) ([016eaa8](https://github.com/descope/descope-js/commit/016eaa88f02379fb9f9a9e6596b00c48572e9ca0)), closes [/github.com/cloudflare/workerd/blob/main/src/workerd/api/http.h#L591](https://github.com/descope//github.com/cloudflare/workerd/blob/main/src/workerd/api/http.h/issues/L591) [#338](https://github.com/descope/descope-js/issues/338)


### Bug Fixes

* Redirect url ([#299](https://github.com/descope/descope-js/issues/299)) ([e1ea11e](https://github.com/descope/descope-js/commit/e1ea11ead5ffe85f8c8cf5d2d1db704a2a5c26f9))

## [2.3.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.2.0...core-js-sdk-2.3.0) (2023-12-09)


### Features

* add form and client custom flow inputs override ([#329](https://github.com/descope/descope-js/issues/329)) ([0d31a8d](https://github.com/descope/descope-js/commit/0d31a8dbd0e8e889e387fbc07246368f0cb6754d))

## [2.2.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.1.0...core-js-sdk-2.2.0) (2023-12-04)


### Features

* Given/Family name support ([#326](https://github.com/descope/descope-js/issues/326)) ([3caebb1](https://github.com/descope/descope-js/commit/3caebb1129ba07a239f2a7c578c541569e718722))

## [2.1.0](https://github.com/descope/descope-js/compare/core-js-sdk-2.0.0...core-js-sdk-2.1.0) (2023-11-21)


### Features

* Add `status` to the user response RELEASE ([#318](https://github.com/descope/descope-js/issues/318)) ([0865665](https://github.com/descope/descope-js/commit/086566564b4fed5d9ffde01ac32343e65e0ee076))

## [2.0.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.10.1...core-js-sdk-2.0.0) (2023-11-12)


### ⚠ BREAKING CHANGES

* Use web components UI (#293)

### Features

* Use web components UI ([#293](https://github.com/descope/descope-js/issues/293)) ([2d0fed7](https://github.com/descope/descope-js/commit/2d0fed7cee3f25b2d4d18a41e0531eba2f3aa8cb))

### [1.10.1](https://github.com/descope/descope-js/compare/core-js-sdk-1.10.0...core-js-sdk-1.10.1) (2023-11-01)

## [1.10.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.9.3...core-js-sdk-1.10.0) (2023-10-26)


### Features

* support also custom oauth providers ([#294](https://github.com/descope/descope-js/issues/294)) ([3a4b205](https://github.com/descope/descope-js/commit/3a4b20531676d518239d4b7f4aa5abbfc57aea42))

### [1.9.3](https://github.com/descope/descope-js/compare/core-js-sdk-1.9.2...core-js-sdk-1.9.3) (2023-10-16)

### [1.9.2](https://github.com/descope/descope-js/compare/core-js-sdk-1.9.1...core-js-sdk-1.9.2) (2023-09-08)

### [1.9.1](https://github.com/descope/descope-js/compare/core-js-sdk-1.9.0...core-js-sdk-1.9.1) (2023-09-08)


### Bug Fixes

* Add custom attributes RELEASE ([#275](https://github.com/descope/descope-js/issues/275)) ([dab21a0](https://github.com/descope/descope-js/commit/dab21a0ff4f163044b9e88289a4c383217610ac0))

## [1.9.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.8.0...core-js-sdk-1.9.0) (2023-09-07)


### Features

* Support sso-apps and saml-idp ([#260](https://github.com/descope/descope-js/issues/260)) ([881b32e](https://github.com/descope/descope-js/commit/881b32ef309ee902f89dcf4765af119377d643eb))

## [1.8.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.7.3...core-js-sdk-1.8.0) (2023-09-06)


### Features

* add preview and storage prefix ([#265](https://github.com/descope/descope-js/issues/265)) ([22ad036](https://github.com/descope/descope-js/commit/22ad03641ab705877b5e0900204a02e71b44e82c))

### [1.7.3](https://github.com/descope/descope-js/compare/core-js-sdk-1.7.2...core-js-sdk-1.7.3) (2023-09-01)

### [1.7.2](https://github.com/descope/descope-js/compare/core-js-sdk-1.7.1...core-js-sdk-1.7.2) (2023-09-01)

### [1.7.1](https://github.com/descope/descope-js/compare/core-js-sdk-1.7.0...core-js-sdk-1.7.1) (2023-09-01)

## [1.7.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.6.5...core-js-sdk-1.7.0) (2023-08-29)


### Features

* separate redirect url and location ([#252](https://github.com/descope/descope-js/issues/252)) ([0ff3c81](https://github.com/descope/descope-js/commit/0ff3c813c9622cf3cc00cfa13c555a8e36238be7))

### [1.6.5](https://github.com/descope/descope-js/compare/core-js-sdk-1.6.4...core-js-sdk-1.6.5) (2023-08-24)

### [1.6.4](https://github.com/descope/descope-js/compare/core-js-sdk-1.6.3...core-js-sdk-1.6.4) (2023-08-21)


### Performance Improvements

* Replace password session ([#247](https://github.com/descope/descope-js/issues/247)) ([5c20127](https://github.com/descope/descope-js/commit/5c201271d6a2d84ddbc504ed6e4864e233dfb924))

### [1.6.3](https://github.com/descope/descope-js/compare/core-js-sdk-1.6.2...core-js-sdk-1.6.3) (2023-08-18)

### [1.6.2](https://github.com/descope/descope-js/compare/core-js-sdk-1.6.1...core-js-sdk-1.6.2) (2023-08-18)

### [1.6.1](https://github.com/descope/descope-js/compare/core-js-sdk-1.6.0...core-js-sdk-1.6.1) (2023-08-17)

## [1.6.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.5.0...core-js-sdk-1.6.0) (2023-08-14)


### Features

* Add logger prop for runner ([#236](https://github.com/descope/descope-js/issues/236)) ([7fd0c2f](https://github.com/descope/descope-js/commit/7fd0c2fa6d62df305c402bf66028cf0567af0d68))

## [1.5.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.4.6...core-js-sdk-1.5.0) (2023-08-08)


### Features

* Add tenant name to userTenant object ([#204](https://github.com/descope/descope-js/issues/204)) ([97ca964](https://github.com/descope/descope-js/commit/97ca96403a8d8a118bb346a3a3ae457cc5bd2040))

### [1.4.6](https://github.com/descope/descope-js/compare/core-js-sdk-1.4.5...core-js-sdk-1.4.6) (2023-07-10)

## [1.4.5](https://github.com/descope/descope-js/compare/core-js-sdk-1.4.4...core-js-sdk-1.4.5) (2023-07-10)

## [1.4.4](https://github.com/descope/descope-js/compare/core-js-sdk-1.4.3...core-js-sdk-1.4.4) (2023-07-07)

## [1.4.3](https://github.com/descope/descope-js/compare/core-js-sdk-1.4.2...core-js-sdk-1.4.3) (2023-06-30)

## [1.4.2](https://github.com/descope/descope-js/compare/core-js-sdk-1.4.1...core-js-sdk-1.4.2) (2023-06-24)

## [1.4.1](https://github.com/descope/descope-js/compare/core-js-sdk-1.4.0...core-js-sdk-1.4.1) (2023-06-23)


### Bug Fixes

* add optional token validations ([#164](https://github.com/descope/descope-js/issues/164)) ([79c0e87](https://github.com/descope/descope-js/commit/79c0e874c05554a1ce370fa6486b44421d3919e1))

## [1.4.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.9...core-js-sdk-1.4.0) (2023-06-22)


### Features

* add getTenants utility function to fetch tenant list from JWT ([#172](https://github.com/descope/descope-js/issues/172)) ([98a1914](https://github.com/descope/descope-js/commit/98a1914387ac907c08aa574ccdcb19ee9d1e0406))

## [1.3.9](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.8...core-js-sdk-1.3.9) (2023-06-19)

## [1.3.8](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.7...core-js-sdk-1.3.8) (2023-06-11)

## [1.3.7](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.6...core-js-sdk-1.3.7) (2023-05-29)

## [1.3.6](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.5...core-js-sdk-1.3.6) (2023-05-22)


### Reverts

* Revert - Revert feat: add oidc flow start param (#120) (#129) (#134) ([a8c7e90](https://github.com/descope/descope-js/commit/a8c7e9049985bf1ae1389ac1ada06342594a9c92)), closes [#120](https://github.com/descope/descope-js/issues/120) [#129](https://github.com/descope/descope-js/issues/129) [#134](https://github.com/descope/descope-js/issues/134)

## [1.3.5](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.4...core-js-sdk-1.3.5) (2023-05-21)


### Bug Fixes

* add types to package.json#exports RELEASE ([#136](https://github.com/descope/descope-js/issues/136)) ([4b11b70](https://github.com/descope/descope-js/commit/4b11b7029474eed9644f57c3aeb52729a0a4d4b7))

## [1.3.4](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.3...core-js-sdk-1.3.4) (2023-05-21)

## [1.3.3](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.2...core-js-sdk-1.3.3) (2023-05-20)

## [1.3.2](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.1...core-js-sdk-1.3.2) (2023-05-19)


### Reverts

* Revert feat: add oidc flow start param (#120) (#129) ([1a43b2d](https://github.com/descope/descope-js/commit/1a43b2d8137b3bccc4a249598ad08a9a6f66b27a)), closes [#120](https://github.com/descope/descope-js/issues/120) [#129](https://github.com/descope/descope-js/issues/129)

## [1.3.1](https://github.com/descope/descope-js/compare/core-js-sdk-1.3.0...core-js-sdk-1.3.1) (2023-05-17)


### Bug Fixes

* Replace name with ID as it's expected ([#127](https://github.com/descope/descope-js/issues/127)) ([0f48b22](https://github.com/descope/descope-js/commit/0f48b225a568860da351ea320ac54fe28be85405))

## [1.3.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.2.3...core-js-sdk-1.3.0) (2023-05-11)


### Features

* add oidc flow start param ([#120](https://github.com/descope/descope-js/issues/120)) ([44248e3](https://github.com/descope/descope-js/commit/44248e3ca7d5f4aaf1dc50e7f369d03a98a55d73))
* totp, saml and oauth are now on user directly ([#122](https://github.com/descope/descope-js/issues/122)) ([0a8938d](https://github.com/descope/descope-js/commit/0a8938d07bfba2f04eed770d8b4b057047a00c3b))

## [1.2.3](https://github.com/descope/descope-js/compare/core-js-sdk-1.2.2...core-js-sdk-1.2.3) (2023-05-05)

## [1.2.2](https://github.com/descope/descope-js/compare/core-js-sdk-1.2.1...core-js-sdk-1.2.2) (2023-05-03)

## [1.2.1](https://github.com/descope/descope-js/compare/core-js-sdk-1.2.0...core-js-sdk-1.2.1) (2023-05-03)


### Bug Fixes

* use type locally instead of exported ([#112](https://github.com/descope/descope-js/issues/112)) RELEASE ([479cf0e](https://github.com/descope/descope-js/commit/479cf0e73e792a55be3d395ea5e4a50fb8716cab))

## [1.2.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.1.0...core-js-sdk-1.2.0) (2023-05-03)


### Features

* Multiple conditions ([#94](https://github.com/descope/descope-js/issues/94)) ([287c9b6](https://github.com/descope/descope-js/commit/287c9b643f409cce4ba117c3b448ccd315329818))

## [1.1.0](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.19...core-js-sdk-1.1.0) (2023-05-01)


### Features

* Add options to merge users in case of phone or email update ([#106](https://github.com/descope/descope-js/issues/106)) ([8fec218](https://github.com/descope/descope-js/commit/8fec218fa7657950e41f3c5b83492cef0396ff29))
* wc redirect auth ([#98](https://github.com/descope/descope-js/issues/98)) ([66980f2](https://github.com/descope/descope-js/commit/66980f222796c13220875dcd96f47256eb4769b6))

## [1.0.19](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.18...core-js-sdk-1.0.19) (2023-04-24)


### Bug Fixes

* Export user created time in user response ([#100](https://github.com/descope/descope-js/issues/100)) ([2d23d08](https://github.com/descope/descope-js/commit/2d23d08d2b60ab99b3700721fa5ed92801fd355c)), closes [descope/etc#2450](https://github.com/descope/etc/issues/2450)

## [1.0.18](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.17...core-js-sdk-1.0.18) (2023-04-22)


### Bug Fixes

* remove oauth redirect ([#96](https://github.com/descope/descope-js/issues/96)) ([7a6c49b](https://github.com/descope/descope-js/commit/7a6c49bd68b20d4167863252dc3f5acbfadbb3bd))

## [1.0.17](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.16...core-js-sdk-1.0.17) (2023-04-19)

## [1.0.16](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.15...core-js-sdk-1.0.16) (2023-04-19)


### Bug Fixes

* improve saml response ([#95](https://github.com/descope/descope-js/issues/95)): RELEASE ([97a0558](https://github.com/descope/descope-js/commit/97a05582a9be62b411e7e4d9f353693b3504db53))

## [1.0.15](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.14...core-js-sdk-1.0.15) (2023-04-12)

## [1.0.14](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.13...core-js-sdk-1.0.14) (2023-04-12)

## [1.0.13](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.12...core-js-sdk-1.0.13) (2023-04-12)

## [1.0.12](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.11...core-js-sdk-1.0.12) (2023-04-03)

## [1.0.11](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.10...core-js-sdk-1.0.11) (2023-03-31)

## [1.0.10](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.9...core-js-sdk-1.0.10) (2023-03-29)


### Bug Fixes

* overriding response clone fn - RELEASE ([#61](https://github.com/descope/descope-js/issues/61)) ([1cb8a83](https://github.com/descope/descope-js/commit/1cb8a83817f9ca68d6506315c68ecb9233c0756b))

## [1.0.9](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.8...core-js-sdk-1.0.9) (2023-03-26)

## [1.0.8](https://github.com/descope/descope-js/compare/core-js-sdk-1.0.7...core-js-sdk-1.0.8) (2023-03-26)

# Changelog
