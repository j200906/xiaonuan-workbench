# 小暖浏览器运行库

本目录随网页发布。引擎文件 xiaonuan_v6.py 来自本项目的小暖 6.0，workspace.py 和 worker.js 是工作台适配层。下列许可仅针对各自第三方项目。

- [Pyodide 0.29.3 源码](https://github.com/pyodide/pyodide/tree/0.29.3) 与 [MPL 2.0](licenses/Pyodide.txt)。前端按 npm 锁文件引入，未更改运行库源码。
- [CPython 3.13.2](https://github.com/python/cpython/tree/v3.13.2) 与 [Python 许可及附带声明](licenses/CPython.txt)，包含标准库、sqlite3 和 ssl 模块。
- [Emscripten 4.0.9](https://github.com/emscripten-core/emscripten/tree/4.0.9) 与 [许可声明](licenses/Emscripten.txt)。
- [SQLite](https://www.sqlite.org/copyright.html) 与 [项目声明](licenses/SQLite.txt)。
- [OpenSSL 1.1.1w](https://github.com/openssl/openssl/tree/OpenSSL_1_1_1w) 与 [许可和致谢](licenses/OpenSSL.txt)。This product includes software developed by the OpenSSL Project for use in the OpenSSL Toolkit (https://www.openssl.org/). This product includes cryptographic software written by Eric Young (eay@cryptsoft.com). This product includes software written by Tim Hudson (tjh@cryptsoft.com).
- 运行库相关组件和上游声明包括 [libffi](licenses/libffi.txt)、[zlib](licenses/zlib.txt)、[XZ](licenses/xz.txt)、[libmpdec](licenses/MPDecimal.txt)、[musl](licenses/musl.txt)、[compiler-rt](licenses/compiler-rt.txt)、[Expat](licenses/expat.txt) 和 [bzip2](licenses/bzip2.txt)。

部署目录中的链接相对于 /xiaonuan/。工作台源码包中的相同文本位于 agent/licenses/。三个扩展包与 pyodide-lock.json 中记录的文件名和校验值一同构建。
