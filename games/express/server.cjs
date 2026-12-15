'use strict';
const createServer = (hub = 4200) => require('../../arcade/server.cjs').createServer('express',hub);
module.exports={createServer};
if(require.main===module)createServer().listen(Number(process.env.PORT)||4215);
