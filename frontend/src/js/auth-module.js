
// Attempts to log in with the provided access token
async function attemptLogin(token){
    if(!token) return null;

    let res = await fetch('http://localhost:4000/user', {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        }
    });

    return res;
}

// Request for a new access token using the refresh token cookie
async function refreshToken(){
    let res = await fetch('http://localhost:4000/user/refresh', {
        method: 'GET',
        credentials: 'include',
    });
    if(res.ok){
        let body = await res.json();
        localStorage.setItem('token', body.accessToken);
        return body.accessToken;
    }
    
    return null;
}

// Makes an authenticated request, refreshing the token if needed
// this is the standard way to make requests to the backend
async function authRequest(url, method='GET', body=null){
    let token = localStorage.getItem("token");
    let headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
    let options = {
        method: method,
        headers: headers,
        credentials: "include"
    };
    if(method !== 'GET' && body){
        options.body = JSON.stringify(body);
    }

    let res = await fetch(url, options);
    switch(res.status){
        case 200:
            return res;
        case 403:
            console.log("Token expired, refreshing...");
            let newToken = await refreshToken();
            if(newToken){
                localStorage.setItem("token", newToken);
                options.headers['Authorization'] = `Bearer ${newToken}`;
                let retryRes = await fetch(url, options);
                if(retryRes.ok){
                    return retryRes;
                } else{
                    window.location.href = "/";
                    throw new Error(`Error retrying request (${retryRes.status}): ${retryRes.statusText}`);
                }
            }

        case 401:
            localStorage.removeItem("token");
            window.location.href = "/";
            throw new Error("Not logged in");
        default:
            // don't know
            break;
    }

    return res;
}

// Checks if the user is logged in, otherwise returns null
async function loginGate(){
    try{
        let res = await authRequest('http://localhost:4000/user');

        if(!res.ok){
            localStorage.removeItem("token");
            return null;
        }

        return res.json();
    } catch(e){
        console.error(e);
    }
}

export { loginGate, refreshToken, authRequest };