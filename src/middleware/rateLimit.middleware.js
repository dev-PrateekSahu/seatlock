import redisClient from "../config/redis.js";

export function rateLimit(maxRequests,windowSeconds,prefix){
    return async function(req,res,next){
        try{
            let who;
            if(req.user?.userId){
                who = `user:${req.user.userId}`;
            }else{
                who = `ip:${req.ip}`;
            }
            const key = `${prefix}:${who}`;
            const count = await redisClient.incr(key);
            if(count===1){
                await redisClient.expire(key,windowSeconds);
            }
            if(count>maxRequests){
                const ttl = await redisClient.ttl(key);
                res.set("Retry-After",String(ttl));
                return res.status(429).json({ error: "Too many requests", retryAfterSeconds: ttl });
            }else{
                next();
            }
        }catch(err){
            console.error(err);
            res.status(500).json({error:"Something went wrong"});
        }
    }
}