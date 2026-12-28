/**
 * Site navigation links, shared by every page.
 * Edit the menus here; the header and footer fragments in src/views/fragments render them.
 * @author: Rohtash Lakra
 */
module.exports = {
    // header menu (shown in both the mobile and the desktop navigation)
    // current:  adds the "(current)" screen-reader text
    // disabled: adds the "disabled" css class
    mainLinks: [
        { label: 'Our story', href: '/our-story.html', current: true },
        { label: 'Sessions', href: '/sessions' },
        { label: 'Robotics', href: '/robotics.html', disabled: true },
        { label: 'Media', href: '/media.html', disabled: true },
        { label: 'Support', href: '/support', disabled: true },
    ],

    // footer menus (one list per column)
    footerLinks: [
        [
            { label: 'Our Story', href: '/our-story.html' },
            { label: 'Sessions', href: '/sessions' },
            { label: 'Robotics', href: '/robotics.html' },
            { label: 'Media', href: '/media.html' },
            { label: 'Support', href: '/support' },
        ],
        [
            { label: 'Careers', href: '/careers' },
            { label: 'Privacy Policy', href: '/privacy-policy' },
            { label: 'Media Inquiries', href: '/media-inquiries' },
            { label: 'Help', href: '/help' },
        ],
    ],
};
