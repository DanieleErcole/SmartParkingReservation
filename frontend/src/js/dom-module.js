import { query } from "./util-module.js";

// Card creation

function createParkingCard({
    id,
    name,
    hours,
    status,
    price,
    location
}, slots = []) {
    const card = document.createElement('div');
    card.className = 'info-box pointer-events-auto relative w-full md:w-fit md:max-w-1/2 p-4 pb-16 sm:pb-4 flex flex-col layer3000';

    let {start, end} = hours;
    let statusClass = status ? 'text-green-600' : 'text-red-600';
    let statusText = status ? 'Open' : 'Closed';
    let slotsText = slots.length > 0 ? `${slots.length} free slots left` : `No free slots available`;

    let bookBtn = document.createElement('a');
    bookBtn.className = 'btn btn-primary absolute bottom-4 right-4 h-fit w-fit px-8 py-2';
    bookBtn.innerText = 'Book Now';
    bookBtn.href = slots.length > 0 ? `../pages/booking.html?id=${id}` : '#';

    if(slots.length === 0){
      bookBtn.className += ' grayscale pointer-events-none';
    }

    card.innerHTML = `
        <div>
        <h2 class="title-font text-2xl mr-4 sm:mr-15">${name}</h2>
        </div>
        <div class="pt-1 pl-1 flex flex-col text-zinc-500">
        <span>
            <i class="pr-1 fas fa-clock"></i>
            <span class="text-sm">${start} - ${end}</span>
            <span>&bull;</span>
            <span class="text-sm ${statusClass}">${statusText}</span>
        </span>
        <span>
            <i class="pr-1 fas fa-euro-sign"></i>
            <span class="text-sm">${price}/h</span>
        </span>
        <span>
            <i class="pr-1 fas fa-car"></i>
            <span class="text-sm">${slotsText}</span>
        </span>
        </div>
        <button class="btn-close absolute top-0 right-0 h-fit w-fit px-3 pb-2">&times;</button>`;
    card.appendChild(bookBtn);

    return card;
}

function createReservationCard({
    lock,
    plate_n,
    park_name,
    start,
    end,
}, onDelete, onEdit, onActivate, isActive = false, isLessThanTenMinOld = false, lockState = "") {
    const card = document.createElement('div');
    card.className = 'relative w-[1fr] py-2 px-4 pb-4 border bg-white rounded-lg border-gray-300';
    
    let activateBtn = document.createElement('button');
    activateBtn.className = 'btn btn-primary w-fit ml-3 px-4 py-2 text-sm';
    activateBtn.innerText = 'Activate';
    activateBtn.onclick = (e) => {
        e.preventDefault();
        onActivate();
    };

    let stateSpan = document.createElement('span');
    stateSpan.className = 'absolute top-3 right-4 text-xs';
    if(isActive){
        switch(lockState){
            case 'reserved':
                activateBtn.innerText = 'Activate';
                stateSpan.innerText = 'Reserved';
                stateSpan.classList.add('text-amber-600');
                break;
            case 'waiting':
                activateBtn.innerText = 'Wait';
                stateSpan.innerText = 'Active';
                stateSpan.classList.add('text-green-500');
        }
    } else{
        stateSpan.innerText = 'Expired';
        stateSpan.classList.add('text-zinc-500');
    }

    let btnContainer = document.createElement('div');
    btnContainer.className = 'flex flex-row justify-end border-t border-gray-300 pt-2';


    if(isActive && isLessThanTenMinOld && lockState !== 'waiting'){
        let deleteBtn = document.createElement('button');
        deleteBtn.className = 'py-1 px-2 text-red-500 hover:text-red-700 cursor-pointer';
        deleteBtn.innerHTML = `<i class="fas fa-trash-alt"></i>`;
        deleteBtn.onclick = onDelete;

        let deleteInfo = document.createElement('span');
        deleteInfo.className = 'flex items-center mr-auto text-zinc-600 text-sm';
        deleteInfo.innerText = 'This reservation was made less than 10 minutes ago — you can still delete it.';

        btnContainer.appendChild(deleteInfo);
        btnContainer.appendChild(deleteBtn);
    }
    if(isActive && lockState !== 'waiting'){
        let editBtn = document.createElement('button');
        editBtn.className = 'py-1 px-2 text-zinc-500 hover:text-zinc-700 cursor-pointer';
        editBtn.innerHTML = `<i class="fas fa-pencil-alt"></i>`;
        editBtn.onclick = onEdit;
        btnContainer.appendChild(editBtn);
    }
    if(isActive) btnContainer.appendChild(activateBtn);
    if(isActive && lockState === 'waiting'){
        let activateInfo = document.createElement('span');
        activateInfo.className = 'flex items-center mr-auto text-zinc-600 font-semibold';
        activateInfo.innerText = 'You can now park your car.';
        btnContainer.prepend(activateInfo);
    }

    card.innerHTML = `
        <h3 class="title-font text-lg pr-16 mb-2">${park_name}</h3>
            <div class="mb-1">
                <span class="base-font text-sm mr-2">Plate number:</span>
                <span class="base-font text-sm">${plate_n}</span>
            </div>
            <div class="mb-1">
                <span class="base-font text-sm mr-2">Reservation date:</span>
                <span class="base-font text-sm">${start}</span>
            </div>
            <div class="mb-1">
                <span class="base-font text-sm mr-2">End:</span>
                <span class="base-font text-sm">${end}</span>
            </div>
            <div class="mb-2">
                <span class="base-font text-sm mr-2">Slot:</span>
                <span class="base-font text-sm">${lock}</span>
            </div>`;

    card.appendChild(btnContainer);
    card.appendChild(stateSpan);

    return card;
}

// Message handling

function messageSetup(){
    let closeBtn = query("#message-block button");
    closeBtn.onclick = (e) => {
        e.preventDefault();
        resetMessageBlock();
    };
}

function resetMessageBlock() {
    let errorDiv = query("#message-block");
    query("#message-text")?.remove();
    errorDiv.classList.add('hidden');
    errorDiv.classList.remove('message-error');
    errorDiv.classList.remove('message-success');
    errorDiv.classList.remove('message-warning');
}

function showError(message) {
    resetMessageBlock();

    let errorDiv = query("#message-block");
    let text = document.createElement('span');
    text.id = "message-text";
    text.innerText = message;
    errorDiv.appendChild(text);
    errorDiv.classList.remove('hidden');
    errorDiv.classList.add('message-error');
}

function showSuccess(message) {
    resetMessageBlock();

    let successDiv = query("#message-block");
    let text = document.createElement('span');
    text.id = "message-text";
    text.innerText = message;
    successDiv.appendChild(text);
    successDiv.classList.remove('hidden');
    successDiv.classList.add('message-success');
}

// Map overlay handling

function closeOverlay() {
    let overlay = query("#bottom-overlay");
    overlay.innerHTML = '';
}

export { createParkingCard, createReservationCard, messageSetup, 
    showError, showSuccess, closeOverlay, resetMessageBlock };