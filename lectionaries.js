// Define some possible Sefaria versions
// (later we will provide an option to choose version)
const tanachWithTeamim         = "\"hebrew|Tanach with Ta'amei Hamikra\"";
const tanachAccordingToMasorah = "\"hebrew|Miqra according to the Masorah\"";
const defaultVersion           = "\"source\"";

async function CallGetText(citations, version) {
  const options = {method: 'GET', headers: {accept: 'application/json'}};
  const baseUrl = "https://www.sefaria.org/api/v3/texts/";
  const params = "?version=" + version +
                 "&return_format=strip_only_footnotes";

  var frame = document.getElementById("content");

  frame.replaceChildren();
  for (citation of citations) {
    var url = baseUrl + citation + params;

    try {
      let response = await fetch(url, options);
      let json = await response.json();
      frame.appendChild(WriteContent(json));
    } catch (err) {
      frame.appendChild(WriteError(err));
      break;
    }
  }
}

function WriteContent(response) {
  // "sections" in the json give a reference to the beginning of the
  // returned text. If whole chapters are requested, the array is
  // length 1, and contains the first chapter. If the request begins
  // with a (possibly mid-chapter) verse, as it does implicitly when
  // making a request by parasha name, the array is length 2 and
  // includes chapter and verse.
  // sectionNames specifies the names of the units, but for our purposes
  // we can assume that they are always "chapter" and "verse" (or
  // "mishna", but that makes no practical difference at least for now)
  // We will use these for zero-based CSS counter-reset, so subtract 1
  var contentDiv = document.createElement("div");
  contentDiv.className = "content-wrapper";
  var firstChapter = response.sections[0] - 1;
  var firstVerse =
      (response.sections.length > 1) ? response.sections[1] - 1: 0;

  // Create a heading for the text. Currently we are using the title
  // returned by the Sefaria API, which is not ideal: for example when
  // the citation is a parasha, it converts it to a from chapter and/
  // verse -- to chapter and verse citation, and that is what it returns
  // as title
  var h2 = document.createElement("h2");
  h2.className = "textHeading";
  h2.appendChild(document.createTextNode(response.heRef));
  h2.style.counterReset = "chapter-number " + firstChapter;
  contentDiv.appendChild(h2);

  // For multi-chapter selection, "text" in the json is an array of
  // chapters each containing an array of verses. For single-chapter
  // selection, it is not an array with one member containing an array of
  // verses, which would be consistent, but just an array of verses. To
  // handle this we use a helper function to which we always pass an array
  // of verses: in the first case we do this by looping through the array
  // of chapters, and in the second case we just pass it "text"
  if (Array.isArray(response.versions[0].text[0])) {
    response.versions[0].text.forEach((chapter, j) => {
      contentDiv.appendChild(LayoutChapter(chapter, j, firstVerse));
    });
  } else {
    contentDiv.appendChild(LayoutChapter(response.versions[0].text, 0,
                                         firstVerse));
  }
  return contentDiv;
}

function LayoutChapter(chapter, chapterIndex, firstVerse) {
  var div = document.createElement("div");
  if (chapterIndex == 0 && firstVerse != 0) {
    // This handles the case where our selection begins mid-chapter,
    // so we need to start the verse numbering from the verse returned
    // in "sections[1]"
    div.style.counterReset = "verse-number " + firstVerse;
  }

  div.className = "chapter";
  var h3 = document.createElement("h3");
  h3.className = "chapterHeading";
  h3.appendChild(document.createTextNode("פרק"));
  div.appendChild(h3);

  // Here we use innerHTML instead of createTextNode, because there is
  // some embedded HTML in the text returned (which we style with CSS)
  chapter.forEach((verse) => {
    var span = document.createElement("span");
    span.className = "verse";
    span.innerHTML = verse;
    div.appendChild(span);
  });

  return div;
}

function CreateLink(cell) {
  var td = document.createElement("td");

  // use innerHTML for the button text so that we can pass in <br> etc.
  var button = document.createElement("button");
  button.className = "apiLink";
  button.setAttribute("onclick",
                      "CallGetText([" + cell[0] + "], " + version + ");");
  button.innerHTML = cell[1];
  td.appendChild(button)

  return td;
}

function WriteError(err) {
  var errorDiv = document.createElement("div");
  errorDiv.className = "BSOD";
  var h2 = document.createElement("h2");
  h2.className = "errorHeading";
  h2.appendChild(MakeElement("span", "", " Error loading text "));
  errorDiv.appendChild(h2);

  var div = document.createElement("div");
  div.className = "errorMessageContainer";

  div.appendChild(MakeElement("p", "",
                              "There seems to be a problem with Sefaria " +
                              "or with your internet connection. " +
                              "Try again later."));
  div.appendChild(MakeElement("p", "",
                              "This is the text of the error message:"));
  div.appendChild(MakeElement("p", "errorMessage", err));

  errorDiv.appendChild(div);
  return errorDiv;
}

function MakeElement(tagName, className, textContent) {
  var element = document.createElement(tagName);
  element.className = className;
  element.appendChild(document.createTextNode(textContent));
  return element;
}

function MishmaraPopulateTable() {
  var table = document.getElementById("tableBody");

  Mishmara.forEach((row) => {
    var tr = document.createElement("tr");

    row.forEach((cell) => {
      tr.appendChild(CreateLink(cell));
    });
    table.appendChild(tr);
  });
}

// Update the date
function UpDate() {
  const date = new Date();
  document.getElementById('DateText').innerHTML =
    new Intl.DateTimeFormat('he-il', {calendar: 'hebrew',
                                      dateStyle: 'long'}).format(date);

  // Scroll to the table row corresponding to today's date.
  // My original assumption was that the options should be
  // {day: "numeric", month: "numeric"}" but that returned the month name.
  // Perhaps this is a bug in Firefox, I didn't test other browsers
  const today = new Intl.DateTimeFormat('en-US', { calendar: 'hebrew',
                                                   day: 'numeric',
                                                   month: 'narrow'})
                                       .formatToParts(date);
  const dd = today.find(part => part.type === 'day')?.value;
  const mm = today.find(part => part.type === 'month')?.value;
  dateID = dd + "." + mm;
  document.getElementById(dateID).scrollIntoView({behavior: "instant",
                                                  block: "center"});
}

function TenachYomiPopulateTable() {
  var table = document.getElementById("tableBody");
  var data = leapYear ? TenachYomiMeuberet : TenachYomiPeshuta;
  var monthsInYear = leapYear ? 13 : 12;
  // monthNumber corresponds to what is returned by Intl.DateTimeFormat,
  // where Tishri is 1, and months from Adar - Ellul change number between
  // leap and non-leap years
  var monthNumber = 0;

  data.forEach((month) => {
    monthTitle = month[0];
    monthNumber++;
    if (monthNumber > monthsInYear) {
      monthNumber = 1;
    }
    dayOfMonth = month[1];
    readings = month[2];
    var header = document.createElement("tr");
    var monthHead = document.createElement("td");
    monthHead.innerHTML = monthTitle;
    monthHead.setAttribute("colspan", 3);
    monthHead.setAttribute("align", "center");
    header.appendChild(monthHead);
    table.appendChild(header);

    readings.forEach((row) => {

      var tr = document.createElement("tr");

      var dayTd = document.createElement("td");

      // Make an id that we can use afterwards to set focus on today's date
      var dateID = dayOfMonth + "." + monthNumber;
      dayTd.setAttribute("id", dateID);

      dayTd.innerHTML = dayOfMonth++;
      tr.appendChild(dayTd);

      row.forEach((cell) => {
        tr.appendChild(CreateLink(cell));
      });

      table.appendChild(tr);
    });
  });

  UpDate();
}
