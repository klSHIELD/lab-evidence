# 实验有据 Lab Evidence

实验数据分析、科研绘图、报告核验与证据追溯。此仓库是从现有项目独立整理的源码快照，包含最近实验快捷删除、版本与回收站多选、影响对比及本机检查。

## 开发与发布

- main 保留已验证的基线，标签 v1.0.0 用于回溯。
- develop 用于下一阶段开发。新功能可从 develop 建立 feature 分支，测试后再合并。
- Git 推送不会自动部署华为云。用户实验数据、生产数据库、证书、密钥和模型权重不在仓库中。

## 本地构建

在仓库根目录使用 Node.js 24 和 npm 执行以下命令。

```sh
npm ci --prefix lab-vendor
node assets.cjs
node build-public.cjs
node --check public-lab/app.js
node build-teaching.cjs --test
```

网页输出位于 public-lab。离线工作台位于 teacher-demo。静态网页可用本地 HTTP 服务打开。base 目录包含构建所需的原始前端和桌面服务源码，修改源文件后需重新构建。构建过程依赖原文件格式，仓库保留原始换行。

## 验证

Windows 上安装 Edge 后可运行 node plus-test.cjs、node bulk-test.cjs、node resume-test.cjs。测试使用临时浏览器配置。teacher-demo 中的数据是模拟案例。

## 服务端

account.cjs 使用 Node.js 内置 SQLite，需要单独运行。cloud-account.js 与账号服务限制生产来源。model.mjs 为可选的本机模型服务，需要另装 node-llama-cpp 并配置模型路径。生产反向代理及系统服务需另行配置。请勿提交真实实验材料和运行时数据。
