document.addEventListener("DOMContentLoaded", function () {

    // SUPABASE CONNECTION
    const supabaseUrl = "https://tsctryqvtnwalgoilagf.supabase.co"
    const supabaseKey = "sb_publishable_7kHY5IRnEAtQ7i5lPtgTFg_MsTwE4pF"
    // =====================================
    // 1. ROOM SELECTION
    // =====================================

    const selectedRoom = document.getElementById("selectedRoom");
    const bookingSection = document.getElementById("bookingForm");

    function chooseRoom(roomName) {
        if (selectedRoom) {
            selectedRoom.value = roomName;

            // Notify any other scripts listening for changes.
            selectedRoom.dispatchEvent(new Event("change", {
                bubbles: true
            }));
        }

        if (bookingSection) {
            bookingSection.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        }

        if (selectedRoom) {
            selectedRoom.focus({
                preventScroll: true
            });
        }
    }

    // Room buttons: select the matching room.
    document.querySelectorAll(".book-room-btn").forEach(function (button) {
        button.addEventListener("click", function (event) {
            event.preventDefault();

            const roomName = button.dataset.room;

            if (roomName) {
                chooseRoom(roomName);
            }
        });
    });

    // Featured booking button: select the deluxe room.
    const bookingButton = document.getElementById("bookingButton");

    if (bookingButton) {
        bookingButton.addEventListener("click", function (event) {
            event.preventDefault();
            chooseRoom("Deluxe Guest Room");
        });
    }


    // =====================================
    // 2. BOOKING FORM
    // =====================================

    const bookingForm = document.getElementById("bookingForm");
    const bookingMessage = document.getElementById("bookingMessage");

    if (bookingForm) {
        const guestName = document.getElementById("guestName");
        const guestEmail = document.getElementById("guestEmail");
        const checkIn = document.getElementById("checkIn");
        const checkOut = document.getElementById("checkOut");
        const guests = document.getElementById("guests");

        // Prevent selecting past dates.
        const today = new Date();
        const localToday = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");

        if (checkIn) {
            checkIn.min = localToday;
        }

        if (checkOut) {
            checkOut.min = checkIn && checkIn.value
                ? checkIn.value
                : localToday;
        }

        // Keep the checkout date after the check-in date.
        if (checkIn && checkOut) {
            checkIn.addEventListener("change", function () {
                checkOut.min = checkIn.value || localToday;

                if (
                    checkOut.value &&
                    checkIn.value &&
                    checkOut.value <= checkIn.value
                ) {
                    checkOut.value = "";
                }
            });
        }

        bookingForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            if (bookingMessage) {
                bookingMessage.textContent = "";
                bookingMessage.style.color = "";
            }

            // Validate required fields.
            if (!bookingForm.checkValidity()) {
                bookingForm.reportValidity();
                return;
            }

            // Validate dates.
            if (checkIn && checkOut) {
                if (checkIn.value < localToday) {
                    showBookingMessage(
                        "Please choose a check-in date that is today or later.",
                        true
                    );
                    return;
                }

                if (checkOut.value <= checkIn.value) {
                    showBookingMessage(
                        "Your check-out date must be after your check-in date.",
                        true
                    );
                    return;
                }
            }

            // Read the form details.
            const name = guestName ? guestName.value.trim() : "";
            const email = guestEmail ? guestEmail.value.trim() : "";
            const room = selectedRoom && selectedRoom.value.trim()
                ? selectedRoom.value.trim()
                : "Room not selected";
            const arrival = checkIn ? checkIn.value : "";
            const departure = checkOut ? checkOut.value : "";
            const guestCount = guests ? guests.value : "";

            // Display a confirmation on the website.

            // save the booking enquiry in the browser.
            const enquiry = {
                name: name,
                email: email,
                room: room,
                checkIn: arrival,
                checkOut: departure,
                guests: guestCount,
                submittedAt: new Date().toLocaleString()
            };

            try {
                const savedEnquiries = JSON.parse(
                    localStorage.getItem("serenaHavenEnquiries") || "[]"
                );

                savedEnquiries.push(enquiry);

                localStorage.setItem(
                    "serenaHavenEnquiries",
                    JSON.stringify(savedEnquiries)
                );

                const response = await fetch("https://formspree.io/f/myejkvrw", {
                    method: "POST",
                    body: new FormData(bookingForm),
                    headers: {
                        Accept: "application/json"
                    }
                });

                if (!response.ok) {
                    let errorDetails = "HTTP" + response.status;

                    try {
                        const results = await response.json();

                        if (results.errors) {
                            errorDetails = results.errors
                            .map(error => error.message)
                            .join(",");
                        }
                    }catch (e) {
                        // Keep the HTTP status if the response isn't JSON.
                    }
                    throw new Error(errorDetails);
                }

                let supabaseSaved = false;

                try {
                    const supabaseResponse = await fetch(
                        supabaseUrl + "/rest/v1/booking_enquiries",
                        {
                            method: "POST",
                            headers: {
                                "apikey": supabaseKey,
                                "Authorization": "Bearer" + supabaseKey,
                                "Content-Type": "application/json",
                                "Prefer": "return-minimal"
                            },
                            body: JSON.stringify({
                                guest_name: name,
                                email: email,
                                room: room,
                                check_in: arrival || null,
                                check_Out: departure || null,
                                guests: guestCount ? Number(guestCount) : null
                            })
                        }
                    );

                    if (!supabaseResponse.ok) {
                        const errorDetails = await supabaseResponse.text();
                        throw new Error(errorDetails);
                    }

                    supabaseSaved = true;
                } catch (supabaseError) {
                    console.error("Supabase save failed:", supabaseError);
                }

                if (supabaseSaved) {
                    showBookingMessage(
                        "Thank you, " + name + "Your enquiry has been saved successfully.",
                        false
                    );
                } else {
                    showBookingMessage(
                        "Your enquiry was sent, but could not be saved to the admin dashboard. Please check the connection and try again.",
                        true
                    );
                }
            }catch (error) {
                showBookingMessage(
                    "Your enquiry could not be saved. Please try again. " + error.message,
                    true
                );
            }
            

            bookingForm.reset();

            // Restore the minimum dates after resetting.
            if (checkIn) {
                checkIn.min = localToday;
            }

            if (checkOut) {
                checkOut.min = localToday;
            }
        });
    }

    function showBookingMessage(message, isError) {
        if (!bookingMessage) {
            alert(message);
            return;
        }

        bookingMessage.textContent = message;
        bookingMessage.style.whiteSpace = "pre-line";
        bookingMessage.style.color = isError ? "#b42318" : "#176b3a";
        bookingMessage.style.padding = "15px";
        bookingMessage.style.marginTop = "15px";
        bookingMessage.style.borderRadius = "8px";
        bookingMessage.style.backgroundColor = isError
            ? "#fff0f0"
            : "#edf8f0";
        bookingMessage.style.display = "block";
        bookingMessage.scrollIntoView({
            behavior: "smooth",
            block: "nearest"
        });
    }


    // =====================================
    // 3. ROOM IMAGE ENLARGEMENT
    // =====================================

    // Add the lightbox styling.
    const lightboxStyles = document.createElement("style");

    lightboxStyles.textContent = `
        .image-lightbox {
            position: fixed;
            inset: 0;
            background: rgba(0, 0, 0, 0.88);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            z-index: 9999;
            cursor: zoom-out;
        }

        .image-lightbox img {
            display: block;
            max-width: 95%;
            max-height: 90vh;
            width: auto;
            height: auto;
            object-fit: contain;
            border-radius: 8px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
        }

        .image-lightbox[hidden] {
            display: none;
        }

        body.lightbox-open {
            overflow: hidden;
        }
    `;

    document.head.appendChild(lightboxStyles);

    // Create the lightbox overlay.
    const lightbox = document.createElement("div");

    lightbox.className = "image-lightbox";
    lightbox.hidden = true;
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-label", "Enlarged room image");

    const enlargedImage = document.createElement("img");
    enlargedImage.alt = "";

    lightbox.appendChild(enlargedImage);
    document.body.appendChild(lightbox);

    // Enlarge images inside the room gallery.
    document.querySelectorAll(".room-gallery .room-card img").forEach(
        function (image) {
            image.style.cursor = "zoom-in";

            image.addEventListener("click", function () {
                enlargedImage.src = image.currentSrc || image.src;
                enlargedImage.alt = image.alt || "Enlarged room image";

                lightbox.hidden = false;
                document.body.classList.add("lightbox-open");
            });
        }
    );

    // Close when clicking the dark background.
    lightbox.addEventListener("click", function (event) {
        if (event.target === lightbox) {
            closeLightbox();
        }
    });

    // Close with the Escape key.
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !lightbox.hidden) {
            closeLightbox();
        }
    });

    function closeLightbox() {
        lightbox.hidden = true;
        enlargedImage.removeAttribute("src");
        document.body.classList.remove("lightbox-open");
    }
    // =====================================
    // BOOKING ENQUIRIES DASHBOARD
    // =====================================

    const viewEnquiriesBtn = document.getElementById("viewEnquiriesBtn");
    const enquiryTableBody = document.getElementById("enquiryTableBody");
    let enquiryCount = document.getElementById("enquiryCount");

    // Create the enquiry count automatically if it is missing.
    if (!enquiryCount && viewEnquiriesBtn) {
        enquiryCount = document.createElement("p");
        enquiryCount.id = "enquiryCount";
        enquiryCount.textContent = "Saved enquiries: 0";
        viewEnquiriesBtn.insertAdjacentElement("afterend", enquiryCount);
    }

    if (viewEnquiriesBtn && enquiryTableBody) {
        viewEnquiriesBtn.addEventListener("click", function () {
            let savedEnquiries = [];

            try {
                savedEnquiries = JSON.parse(
                    localStorage.getItem("serenaHavenEnquiries") || "[]"
                );

                if (!Array.isArray(savedEnquiries)) {
                    savedEnquiries = [];
                }
            } catch (error) {
                if (enquiryCount) {
                    enquiryCount.textContent =
                        "Unable to load enquiries. Please refresh the page.";
                }
                return;
            }

            if (enquiryCount) {
                enquiryCount.textContent =
                    "Saved enquiries: " + savedEnquiries.length;
            }

            enquiryTableBody.replaceChildren();

            if (savedEnquiries.length === 0) {
                const row = document.createElement("tr");
                const cell = document.createElement("td");

                cell.colSpan = 7;
                cell.textContent = "No saved enquiries found.";

                row.appendChild(cell);
                enquiryTableBody.appendChild(row);
                return;
            }

            savedEnquiries.forEach(function (enquiry, index) 
            {
                const row = document.createElement("tr");
                [
                    enquiry.name,
                    enquiry.email,
                    enquiry.room,
                    enquiry.checkIn,
                    enquiry.checkOut,
                    enquiry.guests,
                    enquiry.submittedAt
                ].forEach(function (value) {
                    const cell = document.createElement("td");
                    cell.textContent = value ?? "";
                    row.appendChild(cell);
                });

                const actionCell = document.createElement("td");
                const deleteButton = document.createElement("button");

                deleteButton.type = "button";
                deleteButton.textContent = "Delete";
                deleteButton.style.backgroundColor = "#c0392b";
                deleteButton.style.color = "white";
                deleteButton.style.padding = "10px 16px";
                deleteButton.style.minWidth = "75px";
                deleteButton.style.border = "none";
                deleteButton.style.borderRadius = "6px";
                deleteButton.style.cursor = "pointer";

                deleteButton.addEventListener("click", function () {
                    if (!confirm("Are you sure you want to delete this inquiry?")) {
                        return;
                    }

                    savedEnquiries.splice(index, 1);

                    localStorage.setItem(
                        "serenaHavenEnquiries",
                        JSON.stringify(savedEnquiries)
                    );

                    viewEnquiriesBtn.click();
                });

                actionCell.appendChild(deleteButton);
                row.appendChild(actionCell);
                enquiryTableBody.appendChild(row);
            });
        });
    }

    // =====================================
    // 4. FOOTER YEAR
    // =====================================
    // =====================================
    // 5. EXPORT BOOKING ENQUIRIES TO CSV
    // =====================================

    const exportEnquiriesBtn = document.getElementById("exportEnquiriesBtn");

    if (exportEnquiriesBtn) {
        exportEnquiriesBtn.addEventListener("click", function () {
            let enquiries = [];

            try {
                enquiries = JSON.parse(
                    localStorage.getItem("serenaHavenEnquiries") || "[]"
                );

                if (!Array.isArray(enquiries)) {
                    enquiries = [];
                }
            } catch (error) {
                alert("Unable to read saved enquiries.");
                return;
            }

            if (enquiries.length === 0) {
                alert("There are no saved inquiries to export.");
                return;
            }

            const headers = [
                "Name",
                "Email",
                "Room",
                "Check-In",
                "Check-Out",
                "Guests",
                "SubmittedAt"
            ];

            const rows = enquiries.map(function (enquiry) {
                return [
                    enquiry.name,
                    enquiry.email,
                    enquiry.room,
                    enquiry.checkIn,
                    enquiry.checkOut,
                    enquiry.guests,
                    enquiry.submittedAt
                ];
            });

            function escapeCSV(value) {
                const safeValue = String(value ?? "").replace(/"/g, '""');
                return '"' + safeValue + '"';
            }

            const csvContent = [headers, ...rows]
                .map(function (row) {
                    return row.map(escapeCSV).join(",");
                })
                .join("\r\n");

            const blob = new Blob(
                ["\uFEFF" + csvContent],
                { type: "text/csv;charset=utf-8" }
            );

            const downloadLink = document.createElement("a");
            const fileURL = URL.createObjectURL(blob);

            downloadLink.href = fileURL;
            downloadLink.download = "Serena-Haven-Booking-Enquiries.csv";

            document.body.appendChild(downloadLink);
            downloadLink.click();
            downloadLink.remove();

            URL.revokeObjectURL(fileURL);
        });
    }

    const yearElement = document.getElementById("currentYear");

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }
});