# Third-party notices

OpenIFC is under the MIT license (see `LICENSE`). It includes the software below, each under its own license.

| Library | Version | License | Where |
|---|---|---|---|
| [web-ifc](https://github.com/ThatOpen/engine_web-ifc), by That Open Company | 0.0.81 | MPL-2.0 | `web/vendor/web-ifc`, license in `LICENSE.md` there |
| [@thatopen/fragments](https://github.com/ThatOpen/engine_fragment), by That Open Company | 3.6.2 | MIT, as declared in its package | `web/vendor/fragments` |
| [three.js](https://github.com/mrdoob/three.js) | 0.188.0 | MIT | `web/vendor/three`, license in `LICENSE` there |
| [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2) | 1.0.4443.33 | BSD-style, below | installed app only |

The JavaScript files in `web/vendor` are the published ones, except that `tools/vendor.mjs` turns the package names in their
`import` lines into relative paths and removes the source map links.

## Microsoft.Web.WebView2

```
Copyright (C) Microsoft Corporation. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * The name of Microsoft Corporation, or the names of its contributors 
may not be used to endorse or promote products derived from this
software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
