// Display today's date
document.getElementById('current-date').innerText = new Date().toDateString();

// Array to store tasks
let tasks = [];

function newElement() {
    const taskValue = document.getElementById("taskInput").value;
    const dateValue = document.getElementById("dateInput").value;

    if (taskValue === '' || dateValue === '') {
        alert("Please fill in both the task and the schedule time!");
        return;
    }

    const taskObj = {
        id: Date.now(),
        text: taskValue,
        date: new Date(dateValue),
        completed: false
    };

    tasks.push(taskObj);
    renderTasks();
    
    // Clear inputs
    document.getElementById("taskInput").value = "";
    document.getElementById("dateInput").value = "";
}

function renderTasks() {
    const list = document.getElementById("myUL");
    list.innerHTML = "";

    // Sort tasks by date (Scheduling Logic)
    tasks.sort((a, b) => a.date - b.date);

    tasks.forEach(task => {
        const li = document.createElement("li");
        if (task.completed) li.classList.add('checked');

        li.innerHTML = `
            <div class="task-info">
                <span>${task.text}</span>
                <span class="task-date">📅 ${task.date.toLocaleString()}</span>
            </div>
            <span class="close" onclick="deleteTask(${task.id})">\u00D7</span>
        `;

        li.onclick = (e) => {
            if (e.target.className !== 'close') {
                task.completed = !task.completed;
                renderTasks();
            }
        };

        list.appendChild(li);
    });
}

function deleteTask(id) {
    tasks = tasks.filter(t => t.id !== id);
    renderTasks();
}