async function tryBooking(userNumber){
    const response = await fetch("http://localhost:3000/seats/A2/book",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({userName:"User_"+userNumber})
    });

    const data = await response.json();

    return {
        user:"User_"+userNumber,
        status:response.status,
        data:data
    };
}

const promise = [];

for(let i = 0; i<20; i++){
    promise.push(tryBooking(i));
}

const result = await Promise.all(promise);

let bookCnt = 0, rejectCnt = 0;

for(let i = 0; i<20; i++){
    if(result[i].status===200){
        console.log(result[i].user + " booked the ticket");
        bookCnt++;
    }else rejectCnt++;
}

console.log("Total booked (200):", bookCnt);
console.log("Total rejected (409):", rejectCnt);

