pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import qs.Commons
import qs.Commons as Commons
import qs.Ui

BarWidget {
  id: root
  moduleName: "rafaelduarteamaral.teams"
  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight
  property bool popupOpen: false
  property var rows: {
    try {
      const list = JSON.parse(statusFile.text)
      if (Array.isArray(list) && list.length <= 12)
        return list.filter(x => x && typeof x.name === "string" && /^[a-z0-9-]{1,40}$/.test(x.id))
    } catch(e) {}
    return []
  }
  function badge(n) { return typeof n === "string" && /^(\d{1,6}\+?|•)$/.test(n) && n !== "0" ? n : "" }
  readonly property int chats: rows.filter(x => badge(x.chat)).length
  readonly property int alerts: rows.filter(x => badge(x.chat) || badge(x.count)).length
  function close() { popupOpen = false }
  function launch(action) {
    close()
    Quickshell.execDetached(["electron43", decodeURIComponent(Qt.resolvedUrl("main.js").toString().slice(7)), "--teams-action="+action])
  }
  Commons.WatchedFile {
    id: statusFile
    path: (Quickshell.env("XDG_CONFIG_HOME") || Quickshell.env("HOME")+"/.config")+"/omarchy-teams/bar.json"
  }
  Commons.Translations { id: strings; directory: Qt.resolvedUrl("i18n") }
  WidgetButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: root.vertical ? (root.alerts ? Commons.I18n.formatNumber(root.alerts) : "T") : "Teams" + (root.alerts ? (root.chats ? " 󰍡 " : " • ") + Commons.I18n.formatNumber(root.alerts) : "")
    active: root.alerts > 0
    tooltipText: strings.t("open")
    onPressed: function(mouseButton) {
      if (mouseButton === Qt.RightButton) root.popupOpen = !root.popupOpen
      else root.launch(mouseButton === Qt.MiddleButton ? "calendar" : "open")
    }
  }
  PopupCard {
    id: popup
    anchorItem: root
    bar: root.bar
    owner: root
    open: root.popupOpen
    contentWidth: popup.fittedContentWidth(Style.space(310))
    contentHeight: popup.fittedContentHeight(menu.implicitHeight)
    Flickable {
      anchors.fill: parent
      clip: true
      contentHeight: menu.implicitHeight
      Column {
        id: menu
        width: parent.width
        Repeater {
          model: [{action:"calendar",title:strings.t("calendar")}].concat(root.rows.map(x => ({
            action:"id-"+x.id, title:x.name.slice(0,60), info:root.badge(x.chat) ? strings.t("chat").arg(root.badge(x.chat)) :
              root.badge(x.count) ? strings.t("activity").arg(root.badge(x.count)) : x.count === "0" ? "0" : "—"
          })), [{action:"manage",title:strings.t("manage")},{action:"add",title:strings.t("add")}])
          delegate: Rectangle {
            id: accountRow
            required property var modelData
            width: menu.width
            height: Style.space(35)
            color: mouse.containsMouse ? Qt.alpha(Commons.Color.foreground,0.12) : "transparent"
            Text {
              anchors.left: parent.left
              anchors.leftMargin: Style.space(7)
              anchors.right: info.left
              anchors.verticalCenter: parent.verticalCenter
              textFormat: Text.PlainText
              text: accountRow.modelData.title
              elide: Text.ElideRight
              font.family: button.fontFamily
              font.pixelSize: button.fontSize
              font.bold: !accountRow.modelData.info
              color: Commons.Color.foreground
            }
            Text {
              id: info
              anchors.right: parent.right
              anchors.rightMargin: Style.space(7)
              anchors.verticalCenter: parent.verticalCenter
              textFormat: Text.PlainText
              text: accountRow.modelData.info || ""
              font.family: button.fontFamily
              font.pixelSize: button.fontSize
              color: text.length > 1 ? Commons.Color.urgent : Commons.Color.foreground
            }
            MouseArea {
              id: mouse
              anchors.fill: parent
              hoverEnabled: true
              onClicked: root.launch(accountRow.modelData.action)
            }
          }
        }
      }
    }
  }
}
