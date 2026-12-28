/**
 * Sign-up / login form behavior: floating field labels and the Sign Up / Log In tabs.
 * Needs jQuery, so it must be loaded after jquery.min.js (the footer fragment does that).
 * The bundled jquery.min.js ends with jQuery.noConflict(), which removes the global "$",
 * so the ready callback receives jQuery as its "$" argument.
 */
jQuery(document).ready(function ($) {

    // move the label out of the way (and highlight it) while the field has a value
    $('.form').find('input, textarea').on('keyup blur focus', function (e) {

        var $this = $(this);
        var $label = $this.prev('label');

        if (e.type === 'keyup') {
            if ($this.val() === '') {
                $label.removeClass('active highlight');
            } else {
                $label.addClass('active highlight');
            }
        } else if (e.type === 'blur') {
            if ($this.val() === '') {
                $label.removeClass('active highlight');
            } else {
                $label.removeClass('highlight');
            }
        } else if (e.type === 'focus') {
            if ($this.val() === '') {
                $label.removeClass('highlight');
            } else {
                $label.addClass('highlight');
            }
        }

    });

    // fields that already have a value (e.g. re-shown after an error) start with their label moved out of the way
    $('.form').find('input, textarea').each(function () {
        if ($(this).val() !== '') {
            $(this).prev('label').addClass('active');
        }
    });

    // switch between the Sign Up and Log In forms
    $('.tab a').on('click', function (e) {

        e.preventDefault();

        $(this).parent().addClass('active');
        $(this).parent().siblings().removeClass('active');

        var target = $(this).attr('href');

        $('.tab-content > div').not(target).hide();

        $(target).fadeIn(600);

    });

});
